"""The station. +X points out over the valley and +Y the way the trains run. z = 0 is the top of the rails, and the hall opens at y = 0."""
from math import atan2, cos, hypot, pi, sin, tau
from random import Random

from city import rivets
from kit import PALETTE, Part, rounded_path, swell
from skin import Skin
from train import text_on
from railway import BORE
from railway import SPRING as CROWN

PALETTE |= {
    "station_shell": "#56625f", "station_rib": "#66706a", "station_brick": "#4a3b36", "station_iron": "#39464a", "station_floor": "#5b6265",
    "station_edge": "#8b8778", "station_line": "#a88124", "station_stone": "#a89f8d", "station_ballast": "#3d3c3b", "station_seam": "#22292a",
    "station_amber": "#b8790c", "station_sail": "#b8790c", "glazed": "#8d877c", "collar": "#c48a38", "iron": "#303437", "lantern": "#ffb84c", "amber_dim": "#b8741e", "flagged": "#585c60",
    "station_line_worn": "#8d7638", "station_leather": "#5e3d25", "station_canvas": "#5c6250",
}

FLOOR = .95
BACK = -36
# The top of the cap on a pilaster.
CAP = 6.25
BAY = 7.2
LEFT, RIGHT = -12, 8
SPRING = 6.15
MIDDLE, WIDE, HIGH = -2, 10, 6.4
STEPS = 24


def arch(grow=0, steps=STEPS):
    """The vault from its left foot to its right one."""
    return [(MIDDLE - (WIDE + grow) * cos(pi * i / steps), SPRING + (HIGH + grow) * sin(pi * i / steps)) for i in range(steps + 1)]


def sweep(p, line, y0, y1, mat, inward=True, smooth=True):
    """A strip along an outline of x and z, from y0 to y1."""
    verts = [(x, y, z) for x, z in line for y in (y0, y1)]
    faces = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(len(line) - 1)]
    p.add(verts, faces if inward else [f[::-1] for f in faces], mat, smooth)


def face(p, a, b, y, mat, front=True):
    """The flat band between two outlines with as many points."""
    verts = [(x, y, z) for line in (a, b) for x, z in line]
    n = len(a)
    faces = [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)]
    p.add(verts, faces if front else [f[::-1] for f in faces], mat)


def rib(p, y0, y1, inner, outer, mat):
    """A band around the vault that stands `inner` out from the shell."""
    a, b = arch(-inner), arch(outer)
    sweep(p, a, y0, y1, mat)
    face(p, a, b, y0, mat, False)
    face(p, a, b, y1, mat)


def railing(p, points, mat="station_iron", high=1.05, gap=1.6):
    """Posts and three bars along a line of floor points."""
    for a, b in zip(points, points[1:]):
        for up, r in ((high, .032), (high * .66, .018), (high * .33, .018)):
            p.tube([(a[0], a[1], a[2] + up), (b[0], b[1], b[2] + up)], r, mat, 6)
        long = sum((m - n) ** 2 for m, n in zip(a, b)) ** .5
        count = max(1, round(long / gap))
        for i in range(count + 1):
            x, y, z = (m + (n - m) * i / count for m, n in zip(a, b))
            p.box((x, y, z + high / 2), (.05, .05, high), mat)


def lamp(p, x, y, z, top):
    """A shade on a rod that hangs from `top`."""
    p.tube([(x, y, top), (x, y, z + .2)], .018, "station_iron", 5)
    p.tube([(x, y, z + .24), (x, y, z + .16), (x, y, z)], [.05, .1, .27], "station_iron", 14, caps=False)
    p.blob((x, y, z), (.1, .1, .11), "lantern", rings=6, sides=10)


def pilaster(p, side, y):
    """A battered foot of concrete that carries a rib. `side` is -1 on the left."""
    x = LEFT if side < 0 else RIGHT
    into = -side
    verts = []
    for z, deep, half in ((FLOOR + 1.25, 1.45, .78), (SPRING - .55, .8, .6)):
        for dx, dy in ((0, -half), (deep, -half), (deep, half), (0, half)):
            verts.append((x + into * dx, y + dy, z))
    faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6)]
    p.add(verts, faces if into > 0 else [f[::-1] for f in faces], "station_rib")
    p.box((x + into * .85, y, FLOOR + .6), (1.7, 1.9, 1.3), "station_rib", .94)
    p.box((x + into * .5, y, SPRING - .3), (1.1, 1.42, .5), "station_rib")
    p.box((x + into * .48, y, SPRING + .02), (1.25, 1.6, .16), "station_edge")


def booking(p):
    """A timber booking office in the first bay, below the steam main."""
    p.at(-11.48, -3.76, FLOOR)
    p.box((0, 0, 1.28), (1, 4.95, 2.56), "station_iron")
    p.box((.49, 0, 2.57), (.52, 5.12, .12), "station_edge")
    for y in (-2.4, -.96, 2.4):
        p.box((.55, y, 1.25), (.15, .14, 2.5), "wood")
    # Panelled waiting room door, with a glazed transom.
    p.box((.52, -1.68, 1.2), (.07, 1.24, 2.39), "wood")
    for z, h, mat in ((.53, .73, "station_iron"), (1.54, .94, "pane"), (2.26, .22, "lantern")):
        p.box((.56, -1.68, z), (.04, 1.02, h), mat)
    p.box((.63, -2.08, 1.02), (.12, .05, .31), "collar")
    for i in range(3):
        y = -.36 + i * 1.065
        p.box((.52, y, .5), (.08, .98, .78), "wood")
        p.box((.53, y, 1.74), (.08, 1, 1.33), "pane")
        p.box((.6, y, 2.26), (.05, 1, .22), "amber_dim")
        for dy in (-.24, .24):
            p.box((.61, y + dy, 1.85), (.05, .032, 1.18), "collar")
    p.box((.71, .7, 1.03), (.57, 3.25, .09), "wood")
    p.box((.6, .7, 2.1), (.11, 3.26, .08), "wood")
    p.tube([(.59, 1.67, 2.1), (.59, 1.67, 1.73)], .018, "station_iron", 6)
    p.tube([(.59, 1.67, 1.76), (.59, 1.67, 1.64)], [.07, .23], "collar")
    p.blob((.59, 1.67, 1.64), (.11, .12, .12), "lantern", rings=5, sides=9)
    p.at()

    # A clock and a bank of split flaps hang from the iron hoop.
    for y in (-7.2, -28.8):
        for x in (-7.9, -4.1):
            top = SPRING + (HIGH - .55) * (1 - ((x + 2) / 9.36) ** 2) ** .5
            p.box((x, y, (top + 5.1) / 2), (.065, .065, top - 5.1), "station_iron")
        p.box((-6, y, 5), (4.14, .26, 1.95), "station_iron")
        for s in (-1, 1):
            skin = Skin(p, lambda a, b: (-6 + s * a, y + s * .14, b), -1)
            text_on(skin, "SALTCOURT", 0, 5.51, .39, .01, "cream")
            p.at(-6, y, 4.65, rz=pi if s < 0 else 0)
            for i in range(3):
                z = .31 - .31 * i
                p.box((1.63, .145, z), (.43, .05, .21), ("station_line", "livery", "glaze")[i])
                for j in range(11):
                    x = 1.19 - j * .29
                    p.box((x, .144, z), (.267, .04, .262), "station_seam")
                    if (i + 2 * j) % 7:
                        p.box((x, .17, z), (.09 + .041 * ((i + j) % 4), .02, .044), "station_edge")
            p.at()
            p.tube([(-6, y, 6.78), (-6, y + s * .2, 6.78)], .88, "station_iron", 36)
            p.tube([(-6, y + s * .2, 6.78), (-6, y + s * .22, 6.78)], .78, "cream", 36)
            for i in range(12):
                p.at(-6, y, 6.78, ry=s * i * pi / 6)
                p.box((0, s * .235, .65), (.052, .025, .13), "station_seam")
            for a, h in ((1.12, .4), (-1.95, .59)):
                p.at(-6, y, 6.78, ry=s * a)
                p.box((0, s * .26, h / 2), (.068, .045, h), "station_iron")
            p.at()

    # Enamel posters of the estuary.
    for i, y in enumerate((-9.5, -11, -24.3, -25.8)):
        p.at(-11.86, y, FLOOR + 1.91)
        p.box((0, 0, 0), (.19, 1.23, 1.64), "cream")
        p.box((.1, 0, 0), (.04, 1.12, 1.52), "glaze" if i % 2 else "station_iron")
        p.tube([(.12, .21, .39), (.14, .21, .39)], .21, "station_line", 22)
        for j in range(3):
            x = .15 + .01 * j
            p.add([(x, -.56, -.72), (x, .56, -.72), (x, .56, -.15 * j), (x, -.28 + j * .34, .35 - .25 * j), (x, -.56, -.15 * j)], [(0, 1, 2, 3, 4)], ("station_edge", "glaze", "station_seam")[j])
    p.at()


def trolley(p):
    """A flat cart on four small wheels, with a bar to push it by at -Y."""
    p.box((0, 0, .31), (.72, 1.48, .12), "wood")
    for s in (-1, 1):
        for d in (-1, 1):
            p.tube([(s * x, d * .54, .15) for x in (.28, .36)], .15, "station_iron", 10)
        p.box((s * .31, -.7, .69), (.05, .05, .79), "station_iron")
    p.box((0, -.7, 1.08), (.67, .05, .05), "station_iron")


def mail(p):
    for y in (-13, -26.6, 18.4):
        p.at(-9.95, y, FLOOR, rz=.13 if y == -13 else -.08)
        trolley(p)
        for i, mat in enumerate(("wood", "livery", "glaze")):
            a, z = (.32 if i == 0 else -.3), (.52 if i < 2 else .82)
            p.box((0, a, z), (.62, .52, .29), mat)
            for s in (-1, 1):
                p.box((0, a + s * .17, z), (.63, .04, .3), "collar")
            p.box((.325, a, z), (.04, .16, .045), "station_iron")
    p.at()


def hall():
    p = Part("station_hall")
    booking(p)
    mail(p)
    # The vault: slabs of concrete with open joints, dark behind.
    sweep(p, arch(.1), BACK, 0, "station_seam")
    bays = round(-BACK / BAY)
    line = arch(0, 10)
    for bay in range(bays):
        for part in range(3):
            y0 = BACK + (bay + part / 3) * BAY + .02
            y1 = y0 + BAY / 3 - .04
            for (xa, za), (xb, zb) in zip(line, line[1:]):
                k = .004
                a, b = (xa + (xb - xa) * k, za + (zb - za) * k), (xb - (xb - xa) * k, zb - (zb - za) * k)
                p.add([(a[0], y0, a[1]), (a[0], y1, a[1]), (b[0], y1, b[1]), (b[0], y0, b[1])], [(0, 1, 2, 3)], "station_shell")
    for i in range(bays + 1):
        y = BACK + i * BAY
        if i == bays:
            rib(p, -1.3, 0, .6, .3, "station_rib")
            rib(p, -1.05, .28, .32, .9, "station_edge")
        elif i:
            rib(p, y - .55, y + .55, .5, .1, "station_rib")
            # An iron hoop is bolted under every rib.
            rib(p, y - .3, y + .3, .62, 0, "station_iron")
            hoop = arch(-.64, 44)
            rivets(p, [(x, y + s * .22, z) for x, z in hoop[1:-1] for s in (-1, 1)], "station_iron", .035)
        for side in (-1, 1):
            pilaster(p, side, min(y, -.65) if i else y + .62)
    # Brick between the pilasters, over a skirting of concrete.
    for side, x in ((-1, LEFT), (1, RIGHT)):
        into = -side
        p.box((x - into * .25, BACK / 2, (SPRING - 1) / 2), (.5, -BACK + .1, SPRING + 1.2), "station_brick")
        p.box((x + into * .17, BACK / 2, FLOOR + .45), (.36, -BACK, .95), "station_rib")
        p.box((x + into * .2, BACK / 2, FLOOR + .97), (.46, -BACK, .1), "station_edge")
        p.box((x + into * .12, BACK / 2, SPRING - .06), (.4, -BACK, .3), "station_rib")
        # Pipes follow the foot of the vault, and one more crosses the bricks.
        for dx, z, r in ((.52, SPRING + .42, .11), (.42, SPRING + .75, .07), (.2, 4.35, .055)):
            p.tube([(x + into * dx, BACK, z), (x + into * dx, -.4, z)], r, "station_iron", 8)
            for i in range(20):
                p.tube([(x + into * dx, BACK + 1 + i * 1.8, z), (x + into * dx, BACK + 1.09 + i * 1.8, z)], r * 1.45, "station_iron", 8)
    # The back wall closes around the bore.
    rim = [(x, max(z, -.9)) for x, z in BORE]
    n = len(rim)
    outline = [(LEFT, -.9), (LEFT, 4), (LEFT, SPRING)]
    # It runs on behind the vault, which has more corners.
    curve = arch(.35, 60)
    outline += [curve[round(60 * (i + 1) / (n - 5))] for i in range(n - 6)]
    outline += [(RIGHT, SPRING), (RIGHT, 4), (RIGHT, -.9)]
    face(p, rim, outline, BACK + .02, "station_brick")
    face(p, rim, outline, BACK - 3.6, "station_brick", False)
    big = [(x * 1.16, z if z < CROWN else CROWN + (z - CROWN) * 1.16) for x, z in rim]
    face(p, rim, big, BACK + .3, "station_edge")
    sweep(p, big, BACK, BACK + .3, "station_edge", False)
    sweep(p, rim, BACK - 3.9, BACK + .3, "station_shell")
    return p.build()


def roof():
    """The hall from outside: a vault under ribs, a front of cut stone, and walls down to the hill."""
    p = Part("station_roof")
    outer = arch(1)
    sweep(p, outer, BACK - 3.6, .2, "station_stone", False)
    for i in range(6):
        y = BACK + i * BAY
        y0, y1 = y - .6, min(y + .6, .115)
        a, b = arch(.9), arch(1.5)
        sweep(p, b, y0, y1, "station_edge", False)
        face(p, a, b, y0, "station_edge", False)
        face(p, a, b, y1, "station_edge")
    for side, x in ((-1, LEFT - 1), (1, RIGHT + 1)):
        p.box((x - side * .05, (BACK - 3.6) / 2, -2), (.8, 3.6 - BACK, 16.5), "station_stone")
        p.box((x + side * .15, (BACK - 3.6) / 2, SPRING + .15), (1.1, 3.8 - BACK, .4), "station_edge")
        for i in range(6):
            p.box((x + side * .45, BACK + i * BAY - (.8 if i == 5 else 0), -2.3), (1.3, 1.5, 16.6), "station_stone", .9)
    # The front: wedge-shaped stones around the opening, and a wall above them that ends in a coping.
    count = 27
    for i in range(count):
        a = pi * (i + .5) / count
        deep = 1.75 if i == count // 2 else 1.3
        x, z = MIDDLE - (WIDE + .3 + deep / 2) * cos(a), SPRING + (HIGH + .3 + deep / 2) * sin(a)
        # They stand square to the curve, which is flatter at the top.
        far, up = WIDE + 1, HIGH + 1
        p.at(x, .12, z, ry=atan2(-cos(a) / far, sin(a) / up))
        p.box((0, 0, 0), (pi / count * hypot(far * sin(a), up * cos(a)) - .04, .62, deep), "station_stone")
    p.at()
    ring = arch(1.2)
    top = [(min(max(x * 1.12 + .2, LEFT - 1.6), RIGHT + 1.6), max(z + .9, SPRING + 2.2)) for x, z in ring]
    face(p, ring, top, .1, "station_stone")
    sweep(p, top, -.9, .3, "station_edge", False, False)
    for x0, x1 in ((LEFT - 1.6, LEFT - 0.05), (RIGHT + 0.05, RIGHT + 1.6)):
        p.box(((x0 + x1) / 2, -.45, (SPRING + 2.2 - 10) / 2), (x1 - x0, 1.3, SPRING + 12.2), "station_stone")
    return p.build()


def floor():
    p = Part("station_floor")
    rng = Random(4)
    end = 24
    # Flagstones with open joints.
    p.box(((LEFT + .04 - 2.1) / 2, (BACK + end) / 2, FLOOR - .32), (-2.1 - LEFT - .04, end - BACK, .56), "station_seam")
    rows = 25
    for i in range(rows):
        y0, y1 = (BACK + (end - BACK) * (i + k) / rows for k in (0, 1))
        cuts = [LEFT, *[LEFT + (-2.85 - LEFT) * (k + (.5 if i % 2 else 0)) / 4 for k in range(1, 4)], -2.85]
        for x0, x1 in zip(cuts, cuts[1:]):
            sink = rng.random() * .008
            p.box(((x0 + x1) / 2, (y0 + y1) / 2, FLOOR - .05 - sink), (x1 - x0 - .025, y1 - y0 - .025, .1), "station_floor")
        p.box((-2.68, (y0 + y1) / 2, FLOOR - .05), (.3, y1 - y0 - .02, .1), "station_line")
        p.box((-2.1, (y0 + y1) / 2, FLOOR - .1), (.82, y1 - y0 - .02, .2), "station_edge")
        if i % 3 == 1:
            p.box((-3.1, y0 + .55, FLOOR), (.36, .68, .012), "station_seam")
            for j in range(7):
                p.box((-3.1, y0 + .27 + .09 * j, FLOOR + .014), (.37, .038, .016), "station_iron")
        for j in range(5):
            p.box((-1.72, rng.uniform(y0, y1), FLOOR), (.058, rng.uniform(.025, .14), .01), "station_rib")
    p.box((-2, (BACK + end) / 2, -.1), (.3, end - BACK, 1.8), "station_rib")
    railing(p, [(-2.05, 2.4, FLOOR), (-2.05, end, FLOOR)], gap=1.35)
    railing(p, [(-2.05, end - .1, FLOOR), (LEFT, end - .1, FLOOR)])
    # A narrow platform on the far side of the siding.
    p.box((8.4, 14, FLOOR - .32), (4.4, 20, .56), "station_seam")
    for i in range(15):
        y0, y1 = (4 + 20 * (i + k) / 15 for k in (0, 1))
        p.box((6.55, (y0 + y1) / 2, FLOOR - .1), (.7, y1 - y0 - .02, .2), "station_edge")
        # Feet have worn the paint away where the doors of a train open.
        door = any(abs((y0 + y1) / 2 - at) < 1 for at in (4.9, 14.3))
        p.box((7.07, (y0 + y1) / 2, FLOOR - .05), (.3, y1 - y0 - .02, .1), "station_line_worn" if door else "station_line")
        cuts = [7.23, 8.95, 10.6] if i % 2 else [7.23, 8.1, 9.8, 10.6]
        for x0, x1 in zip(cuts, cuts[1:]):
            p.box(((x0 + x1) / 2, (y0 + y1) / 2, FLOOR - .05 - rng.random() * .008), (x1 - x0 - .025, y1 - y0 - .025, .1), "station_floor")
    p.box((6.4, 14, -.1), (.3, 20, 1.8), "station_rib")
    railing(p, [(10.45, 4.1, FLOOR), (10.45, 23.9, FLOOR), (6.3, 23.9, FLOOR)])
    return p.build()


def track():
    p = Part("station_track")
    rng = Random(9)
    end = 20.25
    for x in (0, 4.2):
        verts = [(x + dx, y, z) for y in (BACK - 3.9 if not x else BACK, 24 if x else end) for dx, z in ((-2.1, -.34), (-1.35, -.2), (1.35, -.2), (2.1, -.34))]
        p.add(verts, [(i, i + 1, i + 5, i + 4) for i in range(3)], "station_ballast")
        last = end if not x else 23
        y = BACK - 3.6 if not x else BACK + .5
        while y < last:
            p.box((x + rng.uniform(-.03, .03), y, -.17), (2.5, .25, .12), "harbor_timber")
            for s in (-1, 1):
                p.box((x + s * .75, y, -.1), (.34, .17, .05), "station_iron")
            y += .66
        for s in (-1, 1):
            long, middle = (last - BACK + 3.9 * (not x)), (last + BACK - 3.9 * (not x)) / 2
            p.box((x + s * .75, middle, -.03), (.075, long, .06), "orchards_track")
            p.box((x + s * .75, middle, -.08), (.03, long, .1), "station_iron")
    # Loose stone heaped along the sleeper ends.
    for x in (0, 4.2):
        for s in (-1, 1):
            for i in range(430):
                y = rng.uniform(BACK, 20)
                d = rng.uniform(1.16, 1.85)
                r = rng.uniform(.035, .095)
                p.at(x + s * d, y, -.21 - max(0, d - 1.35) * .18, rz=y)
                p.add([(-r, -r, 0), (r, -.6*r, 0), (.7*r, r, 0), (-r, .4*r, 0), (0, 0, .8*r)],
                      [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], rng.choice(("station_ballast", "station_rib", "station_floor")))
    # The water crane folds parallel to the siding.
    p.at(7.02, 18, FLOOR)
    p.tube([(0, 0, z) for z in (0, .22, .31, 3.5, 3.64, 4)], [.38, .38, .19, .16, .24, .24], "station_iron", 14)
    p.tube(rounded_path([(0, 0, 3.9), (0, -2.7, 3.9), (0, -2.7, 3.24)], .35), .14, "station_iron")
    p.beam((0, 0, 2.6), (0, -2.1, 3.83), .083, "station_iron")
    for z in (.4, 1.3, 3.5):
        p.tube([(0, 0, z), (0, 0, z + .09)], .23, "collar")
    p.tube([(0, -2.7, 3.25), (0, -2.64, 2.42)], .138, "station_seam")
    p.at(2.1, 2.6, -.28)
    p.box((0, 0, 2.3), (.14, .14, 4.6), "station_iron")
    p.box((0, 0, 4.5), (.56, .28, 1.15), "station_seam")
    for z, mat in ((4.72, "livery"), (4.28, "lantern")):
        p.tube([(0, -.16, z), (0, -.21, z)], .16, mat, 14)
        p.box((0, -.26, z + .18), (.42, .33, .04), "station_iron")
    p.at()
    # The siding ends at a buffer.
    for s in (-1, 1):
        p.beam((4.2 + s * .75, 20.6, 1.1), (4.2 + s * .75, 23.6, -.1), .2, "station_iron")
        p.beam((4.2 + s * .75, 20.6, -.1), (4.2 + s * .75, 20.6, 1.2), .24, "station_iron")
        p.tube([(4.2 + s * .85, 20.5, 1.1), (4.2 + s * .85, 20.1, 1.1)], [.16, .22], "station_iron", 12)
    p.box((4.2, 20.6, 1.1), (2.6, .3, .42), "livery")
    # A gutter runs between the tracks.
    p.box((2.1, (BACK + 24) / 2, -.36), (.7, 24 - BACK, .2), "station_seam")
    return p.build()


# At the harbor a depth step is about 2 cm. Keep the infill well clear of the wall, inside its stone surround.
INFILL = .10


def base():
    """The walls that hold the platforms up over the valley."""
    p = Part("station_base")
    for x0, x1, y0, y1 in ((RIGHT + 1.2, 10.7, 3.5, 24.4), (LEFT - .6, 10.7, 23.8, 26)):
        p.box(((x0 + x1) / 2, (y0 + y1) / 2, -8.2), (x1 - x0, y1 - y0, 15.4), "station_stone")
        p.box(((x0 + x1) / 2, (y0 + y1) / 2, -.42), (x1 - x0 + .3, y1 - y0 + .3, .3), "station_edge")
    p.box((-.6, 12, -.7), (22, 26, .7), "station_rib")
    p.box((9.4, 2, -8.2), (2.6, 4, 15.4), "station_stone")
    # Blind arches, one between every two buttresses.
    for i in range(5):
        y = 3 + i * 5.2
        p.box((11.2, y, -8.4), (1.3, 1.3, 15), "station_stone", .84)
        if i == 4:
            continue
        points = [(y + .65, -14)] + [(y + 2.6 - 1.95 * cos(pi * k / 10), -4 + 1.95 * sin(pi * k / 10)) for k in range(11)] + [(y + 4.55, -14)]
        p.add([(10.7 + INFILL, a, b) for a, b in points], [tuple(range(len(points)))], "station_brick")
        for (a, b), (c, d) in zip(points, points[1:]):
            p.beam((10.76, a, b), (10.76, c, d), .34, "station_edge")
    # The bank behind the platform is held back by a wall.
    for i in range(5):
        y0 = 1.5 + i * 7.6
        top = 10 - i * .7
        p.box((LEFT - .5, y0 + 3.8, 2.2 - i * .1), (1, 7.56, 15.6 - i * 1.2), "station_stone")
        p.box((LEFT - .4, y0 + 3.8, top + .05), (1.3, 7.6, .26), "station_edge")
        p.box((LEFT + .1, y0 + .3, 2.0 - i * .1), (.9, 1, 15 - i * 1.2), "station_stone", .85)
        p.box((LEFT + .12, y0 + .3, top - .42), (1.02, 1.14, .2), "station_edge")
        p.box((LEFT + .04, y0 + 4.1, top - .95), (.2, 6.6, .16), "station_edge")
        # Two blind arches of brick in every bay, with a keystone and a spout that drains the bank behind.
        for middle in (y0 + 2.45, y0 + 5.75):
            spring = top - 2.75
            points = [(middle - 1.3, -5)] + [(middle - 1.3 * cos(pi * k / 12), spring + 1.3 * sin(pi * k / 12)) for k in range(13)] + [(middle + 1.3, -5)]
            p.add([(LEFT + INFILL, a, b) for a, b in points], [tuple(range(len(points)))], "station_brick")
            for (a, b), (c, d) in zip(points, points[1:]):
                p.beam((LEFT + .04, a, b), (LEFT + .04, c, d), .26, "station_edge")
            p.box((LEFT + .1, middle, spring + 1.36), (.3, .3, .46), "station_edge", 1.25)
            p.tube([(LEFT - .05, middle, FLOOR + 1.1), (LEFT + .24, middle, FLOOR + 1.04)], .07, "station_iron", 10, caps=False)
            p.tube([(LEFT + .02, middle, FLOOR + 1.09), (LEFT + .05, middle, FLOOR + 1.08)], .13, "station_iron", 10)
        # Cables sag from one buttress to the next.
        if i < 4:
            for k in range(3):
                high, low = top - 1.5 - k * .16, top - 2.2 - k * .16
                run = [(LEFT + .62, y0 + .3 + 7.6 * n / 10, high + (low - high) * n / 10 - (.2 + .07 * k) * sin(pi * n / 10)) for n in range(11)]
                p.tube(run, .03, "station_seam", 6)
            p.box((LEFT + .58, y0 + .3, top - 1.66), (.08, .1, .56), "station_iron")
    return p.build()


def main():
    """The white main on the left wall. It has cracked with age, and collars of brass hold it."""
    p = Part("station_main")
    x, z, r = -9.35, FLOOR + 3.05, .46
    p.main([(x, BACK, z), (x, .6, z)], r, "glazed", [(x, BACK + 1.2 + i * 2.75, z) for i in range(13)], 28)
    for i in range(13):
        y = BACK + 1.2 + i * 2.75
        p.tube([(x, y - .13, z), (x, y - .1, z), (x, y + .1, z), (x, y + .13, z)], [r + .03, r + .07, r + .07, r + .03], "collar", 28)
        p.box((x + .1, y, z + r + .1), (.2, .16, .12), "collar")
        if i % 2:
            continue
        # A bracket reaches from the wall under the pipe.
        p.box(((LEFT + x) / 2 - .1, y + .5, z - r - .1), (x - LEFT + .5, .14, .12), "station_iron")
        p.beam((LEFT + .3, y + .5, z - r - 1.1), (x + .1, y + .5, z - r - .16), .1, "station_iron")
        p.box((LEFT + .4, y + .5, z - r - .6), (.1, .3, 1.3), "station_iron")
    p.tube([(x, .1, z), (x, .3, z), (x, .5, z)], [r + .32, r + .32, r + .2], "station_iron", 28)
    for i in range(12):
        a = tau * i / 12
        p.tube([(x + (r + .2) * cos(a), .1, z + (r + .2) * sin(a)), (x + (r + .2) * cos(a), .04, z + (r + .2) * sin(a))], .04, "collar", 6)
    return p.build()


def kiosk():
    """The boiler house on the platform: brick in a frame of iron, with a chimney on its roof."""
    p = Part("station_kiosk")
    x0, x1, y0, y1, top = -12, -6.75, .5, 6, FLOOR + 4.1
    p.box(((x0 + x1) / 2, (y0 + y1) / 2, (FLOOR + top) / 2), (x1 - x0 - .2, y1 - y0 - .2, top - FLOOR), "station_brick")
    p.box(((x0 + x1) / 2, (y0 + y1) / 2, FLOOR + .3), (x1 - x0, y1 - y0, .6), "station_rib", .985)
    for x, y in ((x1 - .16, y0 + .16), (x1 - .16, y1 - .16), (x0 + 1.9, y0 + .12)):
        p.box((x, y, (FLOOR + top) / 2), (.34, .34, top - FLOOR), "station_iron")
        p.box((x, y, FLOOR + .38), (.86, .86, .76), "station_rib", .82)
        p.box((x, y, top - .5), (.5, .5, .1), "station_iron")
    for z, grow in ((top - .55, .06), (top - .12, .22)):
        p.box(((x0 + x1) / 2, (y0 + y1) / 2, z), (x1 - x0 + grow, y1 - y0 + grow, .16), "station_iron")
    p.box(((x0 + x1) / 2, (y0 + y1) / 2, top + .02), (x1 - x0 + .5, y1 - y0 + .5, .2), "station_edge")
    rivets(p, [(x0 + .3 + i * .3, y0 - .04, top - .32) for i in range(17)] + [(x1 + .04, y0 + .3 + i * .3, top - .32) for i in range(18)], "station_iron", .032)
    # The front: a door with a lit pane, a fuse box, and pipes.
    for x, wide, lit in ((-7.75, .95, True), (-10.95, .9, False)):
        p.box((x, y0 + .02, FLOOR + 1.12), (wide + .24, .2, 2.24), "station_rib")
        p.box((x, y0 - .06, FLOOR + 1.08), (wide, .12, 2.1), "shutter")
        p.box((x, y0 - .13, FLOOR + 1.6), (wide - .3, .03, .72), "amber_dim" if lit else "station_seam")
        p.box((x + wide * .36, y0 - .16, FLOOR + 1.02), (.05, .08, .16), "brass")
    p.box((-9.5, y0 - .02, FLOOR + 1.5), (.75, .28, .55), "station_iron")
    p.tube(rounded_path([(-9.3, y0 - .02, FLOOR + 1.2), (-9.3, y0 - .02, FLOOR + .8), (-8.9, y0 - .02, FLOOR + .8), (-8.9, y0 - .02, FLOOR + 3.4), (-7.2, y0 - .02, FLOOR + 3.4)], .12), .035, "station_iron", 6)
    p.tube(rounded_path([(-11.7, y0 - .1, FLOOR + 4.9), (-10.9, y0 - .1, FLOOR + 4.9), (-10.9, y0 - .1, FLOOR + 2.7)], .3), .085, "station_iron", 8)
    # The side towards the stair: a shop front with a warm window.
    p.box((x1 - .06, 2.05, FLOOR + 1.12), (.2, 1.3, 2.24), "station_rib")
    p.box((x1 + .03, 2.05, FLOOR + 1.08), (.1, 1.06, 2.1), "shutter")
    p.box((x1 - .06, 4.1, FLOOR + 1.62), (.2, 1.9, 1.4), "station_rib")
    p.box((x1 + .05, 4.1, FLOOR + 1.62), (.02, 1.66, 1.16), "amber_dim")
    # The window stands out as a bay, with a ticket rack, ledgers and an inkwell on its sill.
    for z, h in ((.99, .1), (2.25, .1)):
        p.box((x1 + .18, 4.1, FLOOR + z), (.36, 1.86, h), "station_iron")
    for k in (-1.5, -.5, .5, 1.5):
        p.box((x1 + .32, 4.1 + k * .56, FLOOR + 1.62), (.05, .05, 1.16), "station_iron")
    p.box((x1 + .32, 4.1, FLOOR + 1.86), (.04, 1.7, .04), "station_iron")
    # Paneling to the height of a desk, and a blind half drawn, so that the light falls in between.
    p.box((x1 + .065, 4.1, FLOOR + 1.2), (.02, 1.66, .34), "wood")
    p.box((x1 + .3, 4.1, FLOOR + 2.09), (.02, 1.68, .24), "station_stone")
    p.box((x1 + .3, 4.1, FLOOR + 1.965), (.035, 1.68, .025), "station_seam")
    # The clerk's coat and cap hang by the rack.
    p.box((x1 + .1, 4.72, FLOOR + 1.64), (.07, .26, .46), "station_seam")
    p.box((x1 + .1, 4.72, FLOOR + 1.9), (.09, .16, .07), "shutter")
    for k in range(6):
        p.box((x1 + .12, 3.4 + k * .16, FLOOR + 1.72), (.12, .02, .5), "wood")
        p.box((x1 + .12, 3.8, FLOOR + 1.47 + k * .1), (.12, .82, .015), "wood")
    for k, (wide, turn) in enumerate(((.3, .02), (.27, -.03), (.28, .01), (.22, .04))):
        p.box((x1 + .16, 4.6 + turn, FLOOR + 1.07 + k * .055), (.2, wide, .05), ("wood", "shutter", "station_seam", "station_stone")[k])
    p.tube([(x1 + .16, 4.28, FLOOR + 1.04), (x1 + .16, 4.28, FLOOR + 1.12), (x1 + .16, 4.28, FLOOR + 1.15)], [.05, .05, .02], "station_seam", 10)
    railing(p, [(x0 + .3, y0 - .1, top + .1), (x1 + .1, y0 - .1, top + .1), (x1 + .1, y1 + .1, top + .1), (x0 + .3, y1 + .1, top + .1)], high=.95, gap=1.1)
    # The chimney, its boiler, and a valve.
    x, y = -9.05, 2.6
    p.tube([(x, y, top + z) for z in (.1, .3, .32, 1.85, 1.9, 2.15, 2.18, 2.3)], [.74, .74, .52, .48, .62, .62, .56, .56], "soot", 22, caps=False)
    p.tube([(x, y, top + 2.28), (x, y, top + 1.9)], .5, "station_seam", 18)
    p.tube([(x - 1.35, y + .1, top), (x - 1.35, y + .1, top + .45), (x - 1.35, y + .1, top + .72)], [.55, .55, .2], "station_iron", 18)
    p.tube(rounded_path([(x - 1.35, y + .1, top + .6), (x - 1.35, y + .1, top + .95), (x, y + .1, top + .95)], .2), .09, "station_iron", 8)
    # The lamp at the corner.
    p.tube(rounded_path([(x1 - .1, y0 - .1, FLOOR + 2.75), (x1 + .1, y0 - .5, FLOOR + 2.95), (x1 + .1, y0 - .75, FLOOR + 2.8)], .15), .025, "station_iron", 6)
    lamp(p, x1 + .1, y0 - .75, FLOOR + 2.5, FLOOR + 2.8)
    return p.build()


LANDING = FLOOR + 3.7
DECK = FLOOR + 5


def flight(p, a, b, wide, count):
    """Iron treads between two strings, from the foot `a` to the head `b`. It climbs along x or along y."""
    axis = 0 if abs(b[0] - a[0]) > abs(b[1] - a[1]) else 1
    for i in range(1, count + 1):
        t = (i - .5) / count
        at = [m + (n - m) * t for m, n in zip(a, b)]
        size = [wide, wide, .05]
        size[axis] = abs(b[axis] - a[axis]) / count + .04
        p.box((at[0], at[1], a[2] + (b[2] - a[2]) * i / count - .025), size, "grating")
    for s in (-1, 1):
        off = [0, 0, -.12]
        off[1 - axis] = s * wide / 2
        ends = [[m + n for m, n in zip(end, off)] for end in (a, b)]
        p.beam(*ends, .13, "station_iron")
        p.beam(*[[x, y, z - .2] for x, y, z in ends], .13, "station_iron")
        railing(p, [[x, y, z + .12] for x, y, z in ends], gap=.8)


def footbridge():
    p = Part("station_footbridge")
    flight(p, (-6.1, 8, FLOOR), (-6.1, 12, LANDING), 1.5, 19)
    p.box((-5.75, 12.8, LANDING - .06), (2.2, 1.6, .12), "grating")
    railing(p, [(-6.85, 12, LANDING), (-6.85, 13.6, LANDING), (-4.65, 13.6, LANDING)])
    flight(p, (-4.65, 12.8, LANDING), (-2.4, 12.8, DECK), 1.6, 7)
    p.box((2.9, 12.8, DECK - .05), (10.6, 1.6, .1), "grating")
    for y in (12, 13.6):
        p.box((2.9, y, DECK - .18), (10.6, .14, .36), "station_iron")
        rivets(p, [(-2.2 + i * .4, y + (-.08 if y < 13 else .08), DECK - .18) for i in range(26)], "station_iron", .025)
    railing(p, [(-2.4, 12, DECK), (8.2, 12, DECK), (8.2, 13.6, DECK)], gap=1.05)
    railing(p, [(-2.4, 13.6, DECK), (6.7, 13.6, DECK)], gap=1.05)
    flight(p, (7.45, 18.6, FLOOR), (7.45, 13.6, DECK), 1.5, 25)
    # Columns, each with curved arms.
    for x, reach in ((-4.9, -1), (2.1, 1), (7.6, -1)):
        foot, head = (FLOOR if x != 2.1 else -.3), (LANDING - .12 if x < -4 else DECK - .3)
        for y in (12.1, 13.5):
            p.box((x, y, (foot + head) / 2), (.22, .22, head - foot), "station_iron")
        p.box((x, 12.8, foot + .2), (.7, 2, .4), "station_rib", .85)
        for s in ((reach,) if x != 2.1 else (-1, 1)):
            for y in (12.1, 13.5):
                p.tube([(x + s * 1.6 * (1 - cos(pi / 2 * k / 6)), y, head - 1.5 + 1.5 * sin(pi / 2 * k / 6)) for k in range(7)], .06, "station_iron", 5)
    p.box((-6.7, 13.5, (FLOOR + LANDING) / 2), (.2, .2, LANDING - FLOOR), "station_iron")
    for x in (-3.4, 5.2):
        lamp(p, x, 12.1, DECK - 1, DECK - .3)
    return p.build()


def gantry():
    """The iron that carries the wires and lamps between the tracks and to the right wall."""
    p = Part("station_gantry")
    x, low, high = 2.1, 6.95, 7.45
    end = 3.3
    p.box((x, (BACK + end) / 2, (low + high) / 2), (.05, end - BACK, high - low), "station_iron")
    for z in (low, high):
        p.box((x, (BACK + end) / 2, z), (.3, end - BACK, .05), "station_iron")
    for i in range(38):
        p.box((x, BACK + 1 + i, (low + high) / 2), (.2, .05, high - low), "station_iron")
    rivets(p, [(x - .04, BACK + .4 + i * .4, z) for i in range(97) for z in (low + .1, high - .1)], "station_iron", .028)
    p.tube([(x, end, -.3), (x, end, high + .5)], .13, "station_iron", 10)
    for z in (0, 2.6, low - .1, high + .42):
        p.tube([(x, end, z), (x, end, z + .16)], .2, "station_iron", 10)
    p.box((x, end, -.1), (.62, .62, .6), "station_rib", .85)
    for i in range(1, 6):
        y = BACK + i * BAY if i < 5 else end
        # An arm crosses to the wall, with an arch under it and a lattice between.
        to = RIGHT - .7 if i < 5 else 9.4
        p.box(((x + to) / 2, y, high - .05), (to - x, .16, .22), "station_iron")
        if i < 5:
            # The arch springs from a shoe below the cap of the pier and rises to bear the girder. A post stands on the cap.
            foot, head = (to - .18, 5.45), (x + .1, low - .02)
            curve = [(head[0] + (foot[0] - head[0]) * k / 12, y, head[1] - (head[1] - foot[1]) * (k / 12) ** 2.4) for k in range(13)]
            lattice = [(k, k - 2) for k in (5, 7, 9, 11)]
            p.box((foot[0] + .04, y, foot[1] - .09), (.14, .44, .46), "station_iron")
            rivets(p, [(foot[0] - .035, y + s * .16, foot[1] + up) for s in (-1, 1) for up in (-.25, .07)], "station_iron", .035)
            p.box((foot[0], y, (CAP + high) / 2), (.12, .16, high - CAP), "station_iron")
            p.box((foot[0], y, CAP + .025), (.3, .4, .05), "station_iron")
        else:
            # The last arm bears on a post at each end.
            curve = [(x + (to - x) * k / 12, y, high - .2 - 1.75 * (abs(k / 6 - 1)) ** 2.4) for k in range(13)]
            lattice = [(k, k + (1 if k < 6 else -1)) for k in (1, 2, 3, 9, 10, 11)]
        p.tube(curve, .075, "station_iron", 6)
        for k, to_k in lattice:
            p.beam(curve[k], (curve[to_k][0], y, high - .1), .06, "station_iron")
            p.beam(curve[k], (curve[k][0], y, high - .1), .06, "station_iron")
        # Rods tie it to the vault.
        if i < 5:
            p.tube([(x, y, high), (x, y, 12)], .03, "station_iron", 5)
    p.tube([(x, end - 1.5 * (1 - cos(pi / 2 * k / 6)), low - 1.3 + 1.3 * sin(pi / 2 * k / 6)) for k in range(7)], .06, "station_iron", 5)
    p.tube([(9.4, end, FLOOR), (9.4, end, high + .1)], .13, "station_iron", 10)
    for i in range(5):
        lamp(p, x, -3.9 - i * BAY, 4.75, low)
    return p.build()


def slab_arches(p, x0, x1, y, z0, z1, count, mat):
    """Blind arches in a wall that faces -Y."""
    wide = (x1 - x0) / count
    for i in range(count):
        middle, half = x0 + (i + .5) * wide, wide * .34
        points = [(middle - half, z0)] + [(middle - half * cos(pi * k / 10), z1 - half + half * sin(pi * k / 10)) for k in range(11)] + [(middle + half, z0)]
        p.add([(a, y - INFILL, b) for a, b in points], [tuple(range(len(points)))], mat)
        for (a, b), (c, d) in zip(points, points[1:]):
            p.beam((a, y - .05, b), (c, y - .05, d), .36, "station_edge")


def bastion(p, x0, x1, y0, y1, low, top, arches):
    x, y, wide, deep = (x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0
    p.box((x, y, (low + top) / 2), (wide, deep, top - low), "station_stone")
    for z, grow, high in ((top - .2, .7, .4), (top - 1.3, .3, .24), ((top + 2) / 2, .24, .3)):
        p.box((x, y, z), (wide + grow, deep + grow, high), "station_edge")
    for i in range(arches + 1):
        p.box((x0 + wide * i / arches, y0 - .25, (low + top) / 2 - .7), (.9, .7, top - low - 1.6), "station_stone", .9)
    for i in range(3):
        for side in (x0 - .2, x1 + .2):
            p.box((side, y0 + deep * (i + .5) / 3, (low + top) / 2 - .7), (.7, .9, top - low - 1.6), "station_stone", .9)
    slab_arches(p, x0, x1, y0, 2, (top + 2) / 2 - 1.2, arches, "station_brick")
    slab_arches(p, x0, x1, y0, (top + 2) / 2 + 1.4, top - 2.4, arches, "station_shell")
    p.box((x, y, top + .02), (wide - .5, deep - .5, .05), "flagged")
    # A parapet around the garden.
    for box in (((x, y0 + .15, top + .45), (wide, .3, .9)), ((x, y1 - .15, top + .45), (wide, .3, .9)), ((x0 + .15, y, top + .45), (.3, deep, .9)), ((x1 - .15, y, top + .45), (.3, deep, .9))):
        p.box(*box, "station_stone")
        p.box((box[0][0], box[0][1], top + .95), (box[1][0] + .12, box[1][1] + .12, .12), "station_edge")


SPAN = dict(middle=4, half=8, foot=8.6, rise=8, y0=44, y1=49, deck=18.8)


def gardens():
    """Two bastions that carry gardens, and the bridge between them that the railway runs under."""
    p = Part("station_gardens")
    bastion(p, -26, -9, 41, 58, -12, 19.4, 3)
    bastion(p, 14.5, 28, 36, 51, -32, 20.2, 3)
    p.box((22.5, 46.5, 23), (9, 8, 5.6), "station_stone")
    p.box((22.5, 46.5, 25.9), (9.6, 8.6, .4), "station_edge")
    slab_arches(p, 18, 27, 42.5, 20.4, 24.4, 3, "station_shell")
    m, half, foot, rise, y0, y1, deck = SPAN.values()
    x0, x1 = -9, 14.5
    opening = [(m - half, -30)] + [(m - half * cos(pi * k / 24), foot + rise * sin(pi * k / 24)) for k in range(25)] + [(m + half, -30)]
    outside = [(x0, -30)] + [(x0 + (x1 - x0) * k / 24, deck) for k in range(25)] + [(x1, -30)]
    face(p, opening, outside, y0, "station_stone", False)
    face(p, opening, outside, y1, "station_stone")
    sweep(p, opening, y0, y1, "station_rib")
    for k in range(21):
        a = pi * (k + .5) / 21
        p.at(m - (half + .5) * cos(a), y0 - .06, foot + (rise + .5) * sin(a), ry=a - pi / 2)
        p.box((0, 0, 0), (half * pi / 21 - .04, .3, 1.05), "station_edge")
    p.at()
    # Small openings lighten the haunch on the left.
    for k, x in enumerate((-7.2, -5)):
        points = [(x - .75, 13.4 + k * .8)] + [(x - .75 * cos(pi * i / 8), 15.6 + .75 * sin(pi * i / 8)) for i in range(9)] + [(x + .75, 13.4 + k * .8)]
        p.add([(a, y0 - .03, b) for a, b in points], [tuple(range(len(points)))], "station_shell")
        for (a, b), (c, d) in zip(points, points[1:]):
            p.beam((a, y0 - .05, b), (c, y0 - .05, d), .24, "station_edge")
    p.box(((x0 + x1) / 2, (y0 + y1) / 2, deck + .05), (x1 - x0, y1 - y0 + .7, .3), "station_edge")
    for y in (y0 - .1, y1 + .1):
        p.box(((x0 + x1) / 2, y, deck + .65), (x1 - x0, .28, .9), "station_stone")
        p.box(((x0 + x1) / 2, y, deck + 1.15), (x1 - x0, .42, .12), "station_edge")
    return p.build()


def fan():
    """A round sail of amber glass on a trunk of steel. Its foot is at the origin."""
    p = Part("station_fan")
    spokes, reach, foot, high = 24, 11, 8.6, 12.4

    def bowl(r):
        t = r / reach
        return foot + .55 + (high - foot - .55) * (.25 * t + .75 * t * t)

    p.tube([(0, 0, 0), (0, 0, .5), (0, 0, .55), (0, 0, 2.2), (0, 0, 2.3), (0, 0, 5.4), (0, 0, foot)], [1.4, 1.3, .95, .85, .72, .6, .8], "orchards_steel", 18)
    rings = [.9, 3.6, 6.4, 8.8, reach]
    for i in range(spokes):
        a, b = tau * i / spokes, tau * (i + 1) / spokes
        # The lattice of `amberGlass` has 45 columns. Two of them fit between two spokes.
        u0, u1 = (2 * i + .5) / 45, (2 * i + 2.5) / 45
        for r0, r1 in zip(rings, rings[1:]):
            k = .012
            corners = [(r0, a + k), (r1, a + k * .5), (r1, b - k * .5), (r0, b - k)]
            verts = [(r * cos(t), r * sin(t), bowl(r) + .05) for r, t in corners]
            p.add(verts, [(0, 1, 2, 3)], "station_sail", uvs=[(u0, r0 / reach), (u0, r1 / reach), (u1, r1 / reach), (u1, r0 / reach)])
        p.tube([(r * cos(a), r * sin(a), bowl(r)) for r in rings], [.09, .075, .065, .055, .05], "orchards_steel", 5, caps=False)
        # Struts leave the trunk like branches.
        if i % 2 == 0:
            p.tube([(.5 * cos(a), .5 * sin(a), 5), (1.6 * cos(a), 1.6 * sin(a), 7.2), (3.4 * cos(a), 3.4 * sin(a), 8.8), (6.4 * cos(a), 6.4 * sin(a), bowl(6.4) - .06)], [.2, .16, .12, .07], "orchards_steel", 6, caps=False)
    for r, thick in zip(rings, (.1, .05, .06, .05, .14)):
        p.tube([(r * cos(tau * i / 48), r * sin(tau * i / 48), bowl(r)) for i in range(49)], thick, "orchards_steel", 5, caps=False)
    return p.build()


def case(p, wide, deep, high, mat, corners="station_iron", straps=True):
    """A suitcase that stands on its long side, with rounded corners, a seam around its lid and a handle on top. `deep` is its thickness."""
    r = .045
    loop = [(sx * (wide / 2 - r) + r * cos(a), sz * (high / 2 - r) + r * sin(a) + high / 2)
            for sx, sz, start in ((1, -1, -pi / 2), (1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi)) for a in (start + pi / 6 * k for k in range(4))]
    n = len(loop)
    verts = [(x * k, y, high / 2 + (z - high / 2) * k) for y, k in ((-deep / 2, .95), (-deep / 2 + .015, 1), (deep / 2 - .015, 1), (deep / 2, .95)) for x, z in loop]
    p.add(verts, [(i * n + j, i * n + (j + 1) % n, i * n + n + (j + 1) % n, i * n + n + j) for i in range(3) for j in range(n)] + [tuple(range(n))[::-1], tuple(range(3 * n, 4 * n))], mat)
    seam = [(x * 1.004, deep * .14, high / 2 + (z - high / 2) * 1.004) for x, z in loop]
    p.tube(seam + seam[:1], .006, "station_seam", 5, caps=False)
    for sx in (-1, 1):
        for sz in (0, 1):
            p.box((sx * (wide / 2 - .018), 0, sz * high + (.018 if not sz else -.018)), (.036, deep, .036), corners)
        if straps:
            for y in (-deep / 2 - .003, deep / 2 + .003):
                p.box((sx * wide * .27, y, high / 2), (.035, .008, high * .97), "station_seam")
            p.box((sx * wide * .27, -deep / 2 - .008, high * .66), (.05, .008, .045), "collar")
            p.box((sx * wide * .27, 0, high + .002), (.035, deep, .008), "station_seam")
    p.tube(rounded_path([(-.075, 0, high), (-.075, 0, high + .045), (.075, 0, high + .045), (.075, 0, high)], .025), .011, "station_seam", 6)


def rule(p, a, b, c, d, mat="station_seam"):
    """A printed line or patch: a flat quad, since even the thinnest box is too thick for ink."""
    p.add([a, b, c, d], [(0, 1, 2, 3), (3, 2, 1, 0)], mat)


def far_platform():
    """What the crowd leaves on the platform across the tracks: a shelter with a bench somebody has just left, the times of the trains, and luggage that holds a place in the queue."""
    p = Part("station_far_platform")
    # The shelter turns its back to the wind from the valley. Its posts stand in the paving, and its roof drains towards the rail.
    y0, y1, front, back, high = 7.4, 11.2, 9.15, 10.28, 2.5
    for y in (y0, (y0 + y1) / 2, y1):
        p.box((back, y, FLOOR + high / 2), (.08, .08, high), "station_iron")
        p.box((back, y, FLOOR + .03), (.2, .2, .06), "station_iron")
        p.beam((back, y, FLOOR + high - .55), (back - .62, y, FLOOR + high + .06), .05, "station_iron")
        p.beam((back + .08, y, FLOOR + high - .01), (front - .1, y, FLOOR + high + .21), .07, "station_iron")
    p.at((front + back) / 2, (y0 + y1) / 2, FLOOR + high + .155, ry=.18)
    p.box((0, 0, 0), (1.44, y1 - y0 + .4, .04), "station_iron")
    for i in range(9):
        p.box((0, (i - 4) * .52, .03), (1.44, .035, .03), "station_iron")
    p.at()
    p.tube([(back + .19, y0 - .2, FLOOR + high - .04), (back + .19, y1 + .2, FLOOR + high - .06)], .05, "zinc", 8)
    p.tube([(back + .13, y1 + .12, FLOOR + high - .08), (back + .13, y1 + .12, FLOOR + .1)], .03, "zinc", 8)
    # Boards to the height of a seat back, and amber panes above them.
    for a, b in ((y0, (y0 + y1) / 2), ((y0 + y1) / 2, y1)):
        for k in range(5):
            p.box((back, (a + b) / 2, FLOOR + .2 + k * .19), (.035, b - a - .08, .18), "wood")
        for k in range(3):
            c, d = (a + .06 + (b - a - .12) * t / 3 for t in (k + .02, k + .98))
            if (a, k) == (y0, 1):
                # One pane is gone, and planks cover the hole.
                for j in range(4):
                    p.box((back - .01, (c + d) / 2, FLOOR + 1.3 + j * .24), (.03, d - c + .1, .2 + .02 * (j % 2)), "wood")
                continue
            quad = [(back, c, FLOOR + 1.18), (back, d, FLOOR + 1.18), (back, d, FLOOR + 2.14), (back, c, FLOOR + 2.14)]
            p.add(quad, [(0, 1, 2, 3), (3, 2, 1, 0)], "station_amber", uvs=[(0, 0), (1, 0), (1, 1), (0, 1)])
        for z in (1.15, 2.17):
            p.box((back, (a + b) / 2, FLOOR + z), (.06, b - a, .05), "station_iron")
        for k in (1, 2):
            p.box((back, a + (b - a) * k / 3, FLOOR + 1.66), (.04, .035, 1), "station_iron")
    # The bench hangs from the back posts on brackets.
    for y in (y0 + .3, (y0 + y1) / 2, y1 - .3):
        p.box((back - .27, y, FLOOR + .4), (.5, .05, .05), "station_iron")
        p.beam((back - .06, y, FLOOR + .12), (back - .42, y, FLOOR + .38), .04, "station_iron")
    for k in range(4):
        p.box((back - .12 - k * .115, (y0 + y1) / 2, FLOOR + .445), (.1, y1 - y0 - .3, .035), "wood")
    # Somebody's paper, lunch tin and mug, a coat over the end of the seat, and an umbrella against the post.
    seat = FLOOR + .4625
    for k, (dx, dy, turn) in enumerate(((0, 0, .3), (.02, .03, .36), (-.01, .01, .24))):
        p.at(back - .3 + dx, 8.55 + dy, seat + .006 + k * .008, rz=turn)
        p.box((0, 0, 0), (.27, .36, .007), "cream")
    top = .0045 + swell("cream")
    for k in range(9):
        x, wide, long = -.105 + .026 * k, .005 if k else .012, .15 if k else .11
        rule(p, (x - wide, -long, top), (x + wide, -long, top), (x + wide, long, top), (x - wide, long, top))
    p.at(back - .26, 9.1, seat, rz=-.2)
    p.box((0, 0, .055), (.15, .24, .11), "glaze", .96)
    p.box((0, 0, .115), (.155, .245, .015), "zinc")
    p.tube([(0, -.06, .12), (0, -.05, .16), (0, .05, .16), (0, .06, .12)], .006, "zinc", 5)
    p.at(back - .33, 9.4, seat)
    p.tube([(0, 0, 0), (0, 0, .09)], [.036, .042], "cream", 12)
    p.tube([(0, 0, .078), (0, 0, .08)], .036, "station_seam", 12)
    p.at()
    # The coat follows the seat and falls over its front edge.
    fold = [(back - .05, seat + .3), (back - .07, seat + .05), (back - .3, seat + .025), (back - .49, seat + .02), (back - .53, seat - .1), (back - .52, seat - .34)]
    rows = 9
    verts = [(x - .012 * sin(k * 2.3 + i), 10.35 + (k / (rows - 1) - .5) * (.62 + .05 * i), z + .014 * sin(k * 1.9 + i * .7)) for i, (x, z) in enumerate(fold) for k in range(rows)]
    faces = [(i * rows + k, i * rows + k + 1, i * rows + rows + k + 1, i * rows + rows + k) for i in range(len(fold) - 1) for k in range(rows - 1)]
    p.add(verts, faces + [f[::-1] for f in faces], "station_canvas", True)
    p.tube([(back - .6, y1 - .13, FLOOR), (back - .1, y1 - .06, FLOOR + .74)], [.012, .035], "station_seam", 8)
    p.tube(rounded_path([(back - .1, y1 - .06, FLOOR + .74), (back - .04, y1 - .05, FLOOR + .84), (back + .02, y1 - .15, FLOOR + .84), (back, y1 - .15, FLOOR + .77)], .03), .012, "wood", 6)
    # The times of the trains, at the foot of the stair, where people come down.
    x, y, low, tall = 10.2, 20.6, FLOOR + .8, 1.4
    for d in (-.66, .66):
        p.box((x, y + d, FLOOR + 1.16), (.07, .07, 2.32), "station_iron")
        p.box((x, y + d, FLOOR + .03), (.2, .2, .06), "station_iron")
    p.box((x, y, low + tall / 2), (.07, 1.28, tall), "station_iron")
    p.box((x - .04, y, low + tall / 2 - .11), (.02, 1.18, tall - .32), "cream")
    p.at(x - .05, y, low + tall + .13, ry=-.35)
    p.box((0, 0, 0), (.3, 1.5, .03), "station_iron")
    p.at()
    skin = Skin(p, lambda a, b: (x - .035 - swell("station_iron"), y + a, b), -1)
    text_on(skin, "TRAINS", 0, low + tall - .13, .13, .012, "cream")
    sheet = x - .053 - swell("cream")
    skin = Skin(p, lambda a, b: (sheet, y + a, b), -1)
    for i, (time, to) in enumerate((("6.10", "QUAY"), ("7.25", "UPPER CITY"), ("8.40", "QUAY"), ("11.05", "HARBOR"), ("14.30", "UPPER CITY"), ("17.15", "QUAY"), ("19.50", "UPPER CITY"))):
        z = low + tall - .37 - i * .137
        text_on(skin, time, .4, z, .058, .003, "station_seam")
        text_on(skin, to, -.12, z, .058, .003, "station_seam")
        rule(p, (sheet, y - .55, z - .07), (sheet, y + .55, z - .07), (sheet, y + .55, z - .067), (sheet, y - .55, z - .067))
    # A change is pasted over one row.
    z = low + tall - .37 - 4 * .137
    rule(p, (sheet - .006, y - .43, z - .055), (sheet - .006, y + .17, z - .045), (sheet - .006, y + .165, z + .06), (sheet - .006, y - .435, z + .05), "station_line")
    text_on(Skin(p, lambda a, b: (sheet - .008, y + a, b), -1), "NOT SUNDAYS", -.13, z, .05, .003, "station_seam")
    # A bin for the papers, bolted to the rail.
    for i in range(12):
        a = tau * i / 12
        p.beam((10.18 + .16 * cos(a), 19.35 + .16 * sin(a), FLOOR + .12), (10.18 + .2 * cos(a), 19.35 + .2 * sin(a), FLOOR + .8), .035, "station_iron")
    for z, r in ((.14, .165), (.5, .185), (.79, .2)):
        p.tube([(10.18 + r * cos(tau * i / 16), 19.35 + r * sin(tau * i / 16), FLOOR + z) for i in range(17)], .013, "station_iron", 5, caps=False)
    p.tube([(10.18, 19.35, FLOOR + .1), (10.18, 19.35, FLOOR + .62)], [.13, .16], "station_seam", 12)
    for k, turn in enumerate((.4, 1.9, 2.8)):
        p.at(10.18 + .05 * cos(turn * 3), 19.35 + .06 * sin(turn * 3), FLOOR + .68 + .03 * k, rz=turn, rx=.5 - .3 * k)
        p.box((0, 0, 0), (.16, .2, .035), "cream")
    # A porter's trolley beside the stair, loaded for the next train.
    p.at(9.95, 16.1, FLOOR, rz=.06)
    trolley(p)
    put = lambda dx, dy, z, turn: p.at(9.95 + dx, 16.1 + dy, FLOOR + z, rz=.06 + turn)
    put(0, .33, .37, .03)
    p.box((0, 0, .21), (.62, .7, .42), "station_canvas")
    for d in (-.24, .24):
        p.box((0, d, .21), (.64, .05, .44), "wood")
        p.box((-.325, d, .3), (.02, .07, .08), "collar")
    p.box((0, 0, .3), (.645, .72, .02), "collar")
    put(-.17, -.36, .37, pi / 2 + .04)
    case(p, .56, .2, .4, "station_leather")
    put(.12, -.34, .37, pi / 2 - .05)
    case(p, .62, .22, .46, "glaze", straps=False)
    put(.02, .36, .79, .5)
    p.tube([(0, 0, 0), (0, 0, .2)], .19, "livery", 20)
    p.tube([(0, 0, .15), (0, 0, .215)], .197, "cream", 20)
    # Three bags hold the places of people who wait in the shelter.
    p.at(7.75, 5.1, FLOOR, rz=.25)
    case(p, .6, .19, .42, "station_leather")
    p.at(8.35, 5.28, FLOOR, rz=-.12)
    case(p, .48, .17, .34, "livery")
    p.at(8.98, 5.62, FLOOR, rz=.7)
    p.tube([(-.31, 0, .15), (-.29, 0, .15), (.29, 0, .15), (.31, 0, .15)], [.1, .15, .15, .1], "station_canvas", 14)
    for d in (-.16, .16):
        p.tube([(d + .0, .152 * cos(a), .15 + .152 * sin(a)) for a in (tau * i / 16 for i in range(17))], .009, "station_leather", 5, caps=False)
    for s in (-1, 1):
        p.tube([(-.16, s * .07, .28), (-.1, s * .05, .4), (.1, s * .05, .4), (.16, s * .07, .28)], .012, "station_leather", 6)
    p.at()
    return p.build()


MODELS = {f"station-{name}": build for name, build in {
    "hall": hall, "roof": roof, "floor": floor, "track": track, "base": base, "main": main, "kiosk": kiosk,
    "footbridge": footbridge, "gantry": gantry, "gardens": gardens, "fan": fan, "far-platform": far_platform,
}.items()}
