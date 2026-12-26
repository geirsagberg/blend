"""The station. +X points out over the valley and +Y the way the trains run. z = 0 is the top of the rails, and the hall opens at y = 0."""
from math import atan2, cos, hypot, pi, sin, tau
from random import Random

from city import rivets
from kit import PALETTE, Part, rounded_path
from railway import BORE
from railway import SPRING as CROWN

PALETTE |= {
    "station_shell": "#56625f", "station_rib": "#66706a", "station_brick": "#4a3b36", "station_iron": "#39464a", "station_floor": "#5b6265",
    "station_edge": "#8b8778", "station_line": "#a88124", "station_stone": "#a89f8d", "station_ballast": "#3d3c3b", "station_seam": "#22292a",
    "station_amber": "#b8790c", "glazed": "#8d877c", "collar": "#c48a38", "iron": "#303437", "lantern": "#ffb84c", "amber_dim": "#b8741e", "flagged": "#585c60",
}

FLOOR = .95
BACK = -36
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


def hall():
    p = Part("station_hall")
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
        p.box((x - into * .25, BACK / 2, (SPRING + FLOOR) / 2), (.5, -BACK, SPRING - FLOOR + .2), "station_brick")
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
        y0, y1 = y - .6, min(y + .6, .1)
        a, b = arch(.9), arch(1.5)
        sweep(p, b, y0, y1, "station_edge", False)
        face(p, a, b, y0, "station_edge", False)
        face(p, a, b, y1, "station_edge")
    for side, x in ((-1, LEFT - 1), (1, RIGHT + 1)):
        p.box((x - side * .3, (BACK - 3.6) / 2, -2), (.8, 3.6 - BACK, 16.5), "station_stone")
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
    for x0, x1 in ((LEFT - 1.6, LEFT), (RIGHT, RIGHT + 1.6)):
        p.box(((x0 + x1) / 2, -.45, (SPRING + 2.2 - 10) / 2), (x1 - x0, 1.3, SPRING + 12.2), "station_stone")
    return p.build()


def floor():
    p = Part("station_floor")
    rng = Random(4)
    end = 24
    # Flagstones with open joints.
    p.box(((LEFT - 2.1) / 2, (BACK + end) / 2, FLOOR - .32), (-2.1 - LEFT, end - BACK, .56), "station_seam")
    rows = 25
    for i in range(rows):
        y0, y1 = (BACK + (end - BACK) * (i + k) / rows for k in (0, 1))
        cuts = [LEFT, *[LEFT + (-2.85 - LEFT) * (k + (.5 if i % 2 else 0)) / 4 for k in range(1, 4)], -2.85]
        for x0, x1 in zip(cuts, cuts[1:]):
            sink = rng.random() * .008
            p.box(((x0 + x1) / 2, (y0 + y1) / 2, FLOOR - .05 - sink), (x1 - x0 - .025, y1 - y0 - .025, .1), "station_floor")
        p.box((-2.68, (y0 + y1) / 2, FLOOR - .05), (.3, y1 - y0 - .02, .1), "station_line")
        p.box((-2.1, (y0 + y1) / 2, FLOOR - .1), (.82, y1 - y0 - .02, .2), "station_edge")
    p.box((-2, (BACK + end) / 2, -.1), (.3, end - BACK, 1.8), "station_rib")
    railing(p, [(-2.05, 2.4, FLOOR), (-2.05, end, FLOOR)], gap=1.35)
    railing(p, [(-2.05, end - .1, FLOOR), (LEFT, end - .1, FLOOR)])
    # A narrow platform on the far side of the siding.
    p.box((8.4, 14, FLOOR - .15), (4.4, 20, .3), "station_edge")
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
    # The siding ends at a buffer.
    for s in (-1, 1):
        p.beam((4.2 + s * .75, 20.6, 1.1), (4.2 + s * .75, 23.6, -.1), .2, "station_iron")
        p.beam((4.2 + s * .75, 20.6, -.1), (4.2 + s * .75, 20.6, 1.2), .24, "station_iron")
        p.tube([(4.2 + s * .85, 20.5, 1.1), (4.2 + s * .85, 20.1, 1.1)], [.16, .22], "station_iron", 12)
    p.box((4.2, 20.6, 1.1), (2.6, .3, .42), "livery")
    # A gutter runs between the tracks.
    p.box((2.1, (BACK + 24) / 2, -.36), (.7, 24 - BACK, .2), "station_seam")
    return p.build()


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
        p.add([(10.72, a, b) for a, b in points], [tuple(range(len(points)))], "station_brick")
        for (a, b), (c, d) in zip(points, points[1:]):
            p.beam((10.76, a, b), (10.76, c, d), .34, "station_edge")
    # The bank behind the platform is held back by a wall.
    for i in range(5):
        y0 = 1.5 + i * 7.6
        p.box((LEFT - .5, y0 + 3.8, 2.2 - i * .1), (1, 7.56, 15.6 - i * 1.2), "station_shell")
        p.box((LEFT - .4, y0 + 3.8, 10.05 - i * .7), (1.3, 7.6, .26), "station_edge")
        p.box((LEFT + .1, y0 + .3, 2.0 - i * .1), (.9, 1, 15 - i * 1.2), "station_rib", .85)
    return p.build()


def main():
    """The white main on the left wall. It has cracked with age, and collars of brass hold it."""
    p = Part("station_main")
    x, z, r = -9.35, FLOOR + 3.05, .46
    p.tube([(x, BACK, z), (x, .6, z)], r, "glazed", 28, uv_scale=(1, .4))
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
    p.box((x1 + .05, 4.1, FLOOR + 1.62), (.04, 1.66, 1.16), "amber_dim")
    for k in (-1, 0, 1):
        p.box((x1 + .08, 4.1 + k * .55, FLOOR + 1.62), (.05, .05, 1.16), "station_iron")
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
    for x, reach in ((-4.9, 1), (2.1, 1), (7.6, -1)):
        foot, head = (FLOOR if x != 2.1 else -.3), (LANDING - .2 if x < -4 else DECK - .3)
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
        curve = [(x + (to - x) * k / 12, y, high - .2 - 1.75 * (abs(k / 6 - 1)) ** 2.4) for k in range(13)]
        p.tube(curve, .075, "station_iron", 6)
        for k in (1, 2, 3, 9, 10, 11):
            a, b = curve[k], curve[k + (1 if k < 6 else -1)]
            p.beam(a, (b[0], y, high - .1), .06, "station_iron")
            p.beam(a, (a[0], y, high - .1), .06, "station_iron")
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
        p.add([(a, y - .03, b) for a, b in points], [tuple(range(len(points)))], mat)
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
        for r0, r1 in zip(rings, rings[1:]):
            k = .012
            corners = [(r0, a + k), (r1, a + k * .5), (r1, b - k * .5), (r0, b - k)]
            verts = [(r * cos(t), r * sin(t), bowl(r) + .05) for r, t in corners]
            p.add(verts, [(0, 1, 2, 3)], "station_amber", uvs=[(0, 0), (0, 1), (1, 1), (1, 0)])
        p.tube([(r * cos(a), r * sin(a), bowl(r)) for r in rings], [.09, .075, .065, .055, .05], "orchards_steel", 5, caps=False)
        # Struts leave the trunk like branches.
        if i % 2 == 0:
            p.tube([(.5 * cos(a), .5 * sin(a), 5), (1.6 * cos(a), 1.6 * sin(a), 7.2), (3.4 * cos(a), 3.4 * sin(a), 8.8), (6.4 * cos(a), 6.4 * sin(a), bowl(6.4) - .06)], [.2, .16, .12, .07], "orchards_steel", 6, caps=False)
    for r, thick in zip(rings, (.1, .05, .06, .05, .14)):
        p.tube([(r * cos(tau * i / 48), r * sin(tau * i / 48), bowl(r)) for i in range(49)], thick, "orchards_steel", 5, caps=False)
    return p.build()


MODELS = {f"station-{name}": build for name, build in {
    "hall": hall, "roof": roof, "floor": floor, "track": track, "base": base, "main": main, "kiosk": kiosk,
    "footbridge": footbridge, "gantry": gantry, "gardens": gardens, "fan": fan,
}.items()}
