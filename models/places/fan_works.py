"""The extractor faces -Y. All dimensions are in metres from the shaft."""
from math import cos, sin, tau, pi, hypot, radians, atan2
from random import Random

from kit import PALETTE, Part

PALETTE |= {"fan_plate": "#3a3536", "fan_rib": "#5a5350", "fan_stone": "#6a665f", "fan_wall": "#5a4c3e"}


def bolt(p, x, z, face, r):
    p.tube([(x, face + r * f, z) for f in (0, -.48, -.6)], [r, r, .8 * r], "brass", 8, smooth=False)


def flange(p, profile, mat="steel", opening=(), count=96, at=(0, 0, 1)):
    """Turn a section of the casing around the shaft. `at` moves and scales it."""
    dx, dz, k = at
    verts = [(dx + k * r * cos(tau * j / count), y, dz + k * r * sin(tau * j / count)) for r, y in profile for j in range(count)]
    faces = []
    for row in range(len(profile) - 1):
        for j in range(count):
            if j in opening:
                continue
            a = row * count + j
            b = row * count + (j + 1) % count
            faces.append((a, b, b + count, a + count))
    p.add(verts, faces, mat)


def rotor():
    p = Part("rotor")
    # Six pitched blades, rolled at the edges. They curve like sickles and are widest in the middle.
    for i in range(6):
        p.at(ry=-i * tau / 6)
        verts, faces = [], []
        for j in range(33):
            t = j / 32
            r = 3.75 + 25.95 * t
            for k in range(17):
                s = k / 8 - 1
                a = .36 * (t - .5) + s * (1.4 + 3.2 * sin(pi * .8 * t ** .9)) / r
                verts.append((r * cos(a), .94 * s * (1.3 - t) + .57 * s * s, r * sin(a)))
                a = j * 17 + k
                if j and k:
                    faces.append((a - 18, a - 1, a, a - 17))
        p.add(verts, faces, "steel", True)
        for edge in (0, 16):
            p.tube(verts[edge::17], .083, "brass", 6)
        p.box((4.38, -.98, -.4), (1.86, .9, 2.1), "frame")
        for z in (-1.5, -.1):
            bolt(p, 4.86, z, -1.43, .15)
    p.at()
    p.tube([(0, y, 0) for y in (2.6, -1.1, -1.52, -1.72)], [4, 4, 3.86, 2.8], "frame", 64, smooth=False)
    p.tube([(0, -1.72, 0), (0, -1.9, 0)], 1.12, "zinc", 48)
    for i in range(16):
        a = tau * i / 16
        bolt(p, 1.44 * cos(a), 1.44 * sin(a), -1.78, .105)
    return p.build()


RIBS = (-24, -14, -4.3, 4, 12, 20, 28, 36, 44)


def duct():
    p = Part("duct")
    # The mouth is a ring of iron plates, each bolted on, with lugs where the frame of the bearing meets it.
    flange(p, [(32.8, -26), (32.8, -29), (32.52, -29.3), (30.1, -29.3), (29.84, -29), (29.84, -26), (31.72, -26)], "steel")
    flange(p, [(30.5, -29.32), (30.5, -29.6), (30.0, -29.6), (29.7, -29.2), (29.84, -28)], "brass")
    flange(p, [(33.1, -28.4), (33.1, -29.5), (32.55, -29.5), (32.5, -29.3)], "frame")
    for i in range(36):
        p.at(ry=-i * tau / 36)
        if i != 35:  # The gallery along the cliff passes there.
            bolt(p, 31.5, 0, -29.32, .42)
        if i % 3 == 1:
            p.box((31.5, -29.36, 1.4), (2.1, .12, .5), "frame")
            for x in (30.9, 32.1):
                bolt(p, x, 1.4, -29.42, .12)
    p.at()
    flange(p, [(31.7, -28), (31.7, -9.5)], "fan_plate")
    flange(p, [(31.7, -9.5), (31.7, -6.5)], "fan_plate", range(92, 95))
    flange(p, [(31.7, -6.5), (31.7, 52)], "fan_plate")
    for y in RIBS:
        flange(p, [(31.8, y - 1.5), (30.3, y - 1.5), (30.3, y - .5), (30.95, y - .42), (30.95, y + .42), (30.3, y + .5), (30.3, y + 1.5), (31.8, y + 1.5)], "fan_rib")
        if y < 0:
            for i in range(96):
                p.at(ry=-(i + .5) * tau / 96)
                p.tube([(30.32, y - 1, 0), (30.16, y - 1, 0), (30.12, y - 1, 0)], [.13, .11, .02], "brass", 6)
            p.at()
    flange(p, [(30.3, -2.5), (30, -2.3), (30, 2.8), (31.7, 2.8)], "steel")
    # The front bearing stands still. Its three box arms reach the ring at depth 24.
    p.tube([(0, y, 0) for y in (-1.8, -4.8, -5, -5.26)], [2.64, 2.64, 2.42, 2.21], "steel", 64, smooth=False)
    p.tube([(0, -5.26, 0), (0, -5.41, 0)], 1.53, "zinc", 48)
    for i in range(14):
        a = tau * i / 14
        bolt(p, 1.9 * cos(a), 1.9 * sin(a), -5.26, .145)
    for i in range(3):
        p.at(ry=-pi / 2 - i * tau / 3)
        p.box((16, -4, 0), (29, .95, 1), "frame")
        for s in (-1, 1):
            p.box((16, -4, s * .5), (29, 1.23, .14), "steel")
        for x in (2.6, 29.5):
            p.box((x, -4, 0), (1.54, 1.57, 2.1), "steel")
            for z in (-.53, .53):
                bolt(p, x, z, -4.78, .19)
        p.box((29.9, -4, 0), (1.2, 2.6, 3.6), "frame")
    # The feeds follow the wall up around the bore, held off it by ceramic insulators.
    p.at()
    for k, y in enumerate((-9.9, -10.25, -10.6)):
        p.tube([((31.1 - .12 * k) * cos(a), y, (31.1 - .12 * k) * sin(a)) for a in (radians(-26 + d * 2) for d in range(56))], .095, "frame", 8)
    for d in (-22, -9, 7, 24, 42, 60, 78):
        p.at(ry=-radians(d))
        p.box((31.2, -10.25, 0), (.9, 1.5, .34), "steel")
        for i in range(5):
            p.tube([(30.62 - i * .19, -10.25, 0), (30.5 - i * .19, -10.25, 0)], [.42 - .04 * i, .3 - .03 * i], "glaze", 14)
    p.at()
    for h in (-13.3, -13.6, -13.9):
        x = (31.2 ** 2 - h ** 2) ** .5
        p.tube([(x, -z, h) for z in (2, 9, 16, 23, 28)], .075, "frame", 8)
    # The tunnel behind the fan shrinks and bends away to the left.
    x, z, y, k, count = 0, 0, 52, 1, 46
    turned = 0
    for i in range(count):
        step = 7.2 * k
        nx, ny, nk = x - step * sin(turned), y + step * cos(turned), k * .945
        turned = min(.5, turned + .021)
        flange(p, [(31.7, y), (30, y), (30, y + 2.2 * k), (31.7, y + 2.2 * k)], "fan_rib", at=(x, z, k), count=64)
        ring = [(cx + ck * 31.7 * cos(tau * j / 64), cy, cz + ck * 31.7 * sin(tau * j / 64)) for cx, cy, cz, ck in ((x, y, z, k), (nx, ny, z, nk)) for j in range(64)]
        p.add(ring, [(j, (j + 1) % 64, 64 + (j + 1) % 64, 64 + j) for j in range(64)], "fan_plate")
        # One long lamp at the shoulder of each bay, and small ones along the walk on the right.
        a0 = radians(150)
        p.tube([(x + k * 29.7 * cos(a0 + d), y + 1.1 * k, z + k * 29.7 * sin(a0 + d)) for d in (-.1, -.05, 0, .05, .1)], .26 * k, "ceramic", 6)
        p.box((x + k * 27.5, y + 1.1 * k, z - 13 * k), (.55 * k, .55 * k, .8 * k), "lamp")
        p.box((x + k * 28, y + 3.6 * k, z - 14.6 * k), (3.4 * k, 7.4 * k, .4 * k), "steel")
        x, y, k = nx, ny, nk
    p.tube([(x, y - .1, z), (x, y + .2, z)], 31.7 * k, "ceramic", 32)
    # Lamps on the ribs near the fan.
    for y in (4, 12, 20, 28, 36, 44):
        a0 = radians(150)
        p.tube([(29.95 * cos(a0 + d), y, 29.95 * sin(a0 + d)) for d in (-.1, -.05, 0, .05, .1)], .26, "ceramic", 6)
        p.box((28, y, -13), (.5, .5, .75), "lamp")
        p.box((28.6, y + 4, -14.6), (3.4, 8, .4), "steel")
    # The crane rail, worn golden where the hook runs.
    p.box((-3, -12, -1.05), (8, .4, .1), "frame")
    p.box((-3, -12, -1.45), (8, .12, .8), "frame")
    p.box((-3, -12, -1.9), (8, .4, .12), "brass")
    for x in (-6.6, .6):
        p.tube([(x, -12, -1), (x, -12, 31)], .065, "frame", 8)
    return p.build()


def lamp(p, x, y, z, wall):
    """A lamp in a cage under a small hood, on a bent pipe. `wall` points to what it hangs from."""
    wx, wy = wall
    p.tube([(x + wx * f, y + wy * f, z + h) for f, h in ((1, .3), (.45, .5), (.2, .55), (.04, .48), (0, .34))], .035, "frame", 8)
    p.tube([(x + wx * .96, y + wy * .96, z + .3), (x + wx * 1.02, y + wy * 1.02, z + .3)], .14, "steel", 12, smooth=False)
    p.tube([(x, y, z + h) for h in (.17, .2, .28, .36)], [.23, .22, .11, .07], "frame", 16)
    p.tube([(x, y, z + h) for h in (.17, .1, -.06, -.16, -.2)], [.115, .125, .12, .085, .02], "lamp", 14)
    for i in range(6):
        a = tau * i / 6
        p.tube([(x + r * cos(a), y + r * sin(a), z + dz) for r, dz in ((.15, .17), (.155, 0), (.135, -.14), (.02, -.24))], .011, "frame", 5)
    for dz in (-.09, .05):
        p.tube([(x, y, z + dz), (x, y, z + dz + .02)], .16, "frame", 14, smooth=False)


def rail(p, a, b, first=True):
    """A pipe rail from a to b, with collars where the pipes meet. Without `first` it goes on from the post of the one before."""
    (ax, ay, az), (bx, by, bz) = a, b
    long = hypot(bx - ax, by - ay, bz - az)
    count = max(1, round(long / 1.6))
    on = lambda t, h=0: (ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t + h)
    for i in range(0 if first else 1, count + 1):
        t = i / count
        x, y, z = on(t)
        p.box((x, y, z + .04), (.17, .17, .08), "frame")
        p.tube([(x, y, z), (x, y, z + 1.1)], .042, "steel", 8)
        for h in (.58, 1.08):
            p.tube([(x, y, z + h - .07), (x, y, z + h - .05), (x, y, z + h + .05), (x, y, z + h + .07)], [.045, .066, .066, .045], "steel", 10)
            for s in (-.09, .05):
                q = s / long
                if 0 < t + q and t + q + .05 / long < 1:
                    p.tube([on(t + q, h), on(t + q + .05 / long, h)], .062 if h > 1 else .05, "steel", 10)
    for h, r in ((.58, .036), (1.08, .048)):
        p.tube([on(0, h), on(1, h)], r, "brass" if h > 1 else "steel", 10)


def walk(p, left, right, width):
    """A grated floor along x between two channels."""
    p.box(((left + right) / 2, 0, -.06), (right - left, width - .24, .06), "grating")
    for side in (-1, 1):
        y = side * (width / 2 - .06)
        p.box(((left + right) / 2, y, -.12), (right - left, .12, .28), "steel")
        for i in range(int((right - left) / .8)):
            p.tube([(left + .4 + i * .8, y, .02), (left + .4 + i * .8, y, .045)], .03, "brass", 6)
    for i in range(round((right - left) / 1.5) + 1):
        p.box((left + (right - left) * i / round((right - left) / 1.5), 0, -.16), (.1, width - .2, .14), "frame")


def beside(path, off):
    """The line that runs `off` to the left of a path, with its corners cut so that both sides of a bend meet."""
    ways = [atan2(b[1] - a[1], b[0] - a[0]) for a, b in zip(path, path[1:])]
    out = []
    for i, (x, y, z) in enumerate(path):
        a, b = ways[max(0, i - 1)], ways[min(i, len(ways) - 1)]
        k = off / (1 + cos(b - a))
        out.append((x - k * (sin(a) + sin(b)), y + k * (cos(a) + cos(b)), z))
    return out


def plank(p, corners, top, high, mat):
    """A flat piece with any four corners, counterclockwise from above."""
    p.add([(x, y, z + top - h) for h in (high, 0) for x, y, z in corners], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat)


def way(p, path, width, guards):
    """A grated walk along a path, between two channels that turn with it. `path` is in metres from the shaft with y up, as in the game.
    `guards` says for each stretch on which sides a rail stands: 1 is the left on the way there."""
    path = [(x, -z, y) for x, y, z in path]
    edge = {s: beside(path, s * width / 2) for s in (-1, 1)}
    lip = {s: beside(path, s * (width / 2 - .12)) for s in (-1, 1)}
    bolts = {s: beside(path, s * (width / 2 - .06)) for s in (-1, 1)}
    rails = {s: beside(path, s * (width / 2 - .08)) for s in (-1, 1)}
    for i, sides in enumerate(guards):
        j = i + 1
        plank(p, (lip[-1][i], lip[-1][j], lip[1][j], lip[1][i]), -.03, .06, "grating")
        plank(p, (edge[-1][i], edge[-1][j], lip[-1][j], lip[-1][i]), .02, .28, "steel")
        plank(p, (lip[1][i], lip[1][j], edge[1][j], edge[1][i]), .02, .28, "steel")
        on = lambda line, t: tuple(a + (b - a) * t for a, b in zip(line[i], line[j]))
        long = hypot(path[j][0] - path[i][0], path[j][1] - path[i][1])
        for k in range(int(long / .8)):
            for s in (-1, 1):
                x, y, z = on(bolts[s], (k + .5) * .8 / long)
                p.tube([(x, y, z + .02), (x, y, z + .045)], .03, "brass", 6)
        for k in range(1, round(long / 1.5)):
            (ax, ay, az), (bx, by, bz) = (on(lip[s], k / round(long / 1.5)) for s in (-1, 1))
            p.beam((ax, ay, az - .16), (bx, by, bz - .16), .12, "frame")
        for s in sides:
            rail(p, rails[s][i], rails[s][j], i == 0 or s not in guards[i - 1])


def slope(p, a, b, width, guards=()):
    """A stair from a to b, in metres from the shaft with y up as in the game."""
    ax, ay, az = a[0], -a[2], a[1]
    bx, by, bz = b[0], -b[2], b[1]
    flat = hypot(bx - ax, by - ay)
    way = atan2(by - ay, bx - ax)
    p.at(ax, ay, az, rz=way)
    count = round((bz - az) / .19)
    for i in range(count):
        p.box(((i + .5) * flat / count, 0, (i + 1) * (bz - az) / count - .04), (flat / count + .05, width - .1, .05), "grating")
    for s in (-1, 1):
        p.beam((0, s * width / 2, -.05), (flat, s * width / 2, bz - az - .05), .24, "steel")
        if s in guards:
            rail(p, (0, s * (width / 2 - .08), .05), (flat, s * (width / 2 - .08), bz - az + .05))
    p.at()


# From the mole to the cliff on the left, along it into the mouth, and out to the stage, as in the game.
BRIDGE = [(-14.2, -23.46, 70.2), (-34.8, -23.5, 51.7), (-28.25, -22.3, 33.1), (-18.2, -22.3, 30.9), (-18.2, -22.3, 19), (-10, -22.3, 19), (-.7, -22.3, 19)]
LAMPS_IN = [(29.1, -4.75, 27), (29.1, -4.75, 21), (29.1, -4.75, 16.4), (29.1, -4.75, 11), (29.1, -4.75, 6.4)]


def smooth(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def cliff_at(x):
    """Where the cliff stands, as `cliffAt` in the game."""
    return 28 + 27 * smooth(-x, 33, 47) - .33 * max(0, x - 46)


def walks():
    p = Part("walks")
    # The lower gallery, broken in the middle. The left half hangs from the bearing frame, and the right half is braced against the wall.
    lower = dict(x=10, y=-6.8, z=-18.6, rz=-.36)
    p.at(**lower)
    for left, right in ((-8.5, -2), (2, 12.6)):
        walk(p, left, right, 3)
        for side in (-1, 1):
            rail(p, (left, side * 1.4, 0), (right - 3 if side == -1 and left > 0 else right, side * 1.4, 0))
            p.box(((left + right) / 2, side * 1.3, -.36), (right - left, .16, .3), "frame")
        tip = right if left < 0 else left
        for i in range(11):
            y = sin(i * 7) * 1.35
            p.tube([(tip, y, -.1), (tip + .23 * sin(i), y + .15, -.56), (tip + .4 * sin(i), y, -.74 - 1.5 * cos(i) ** 2)], .03, "frame", 5)
        for i in range(4):
            y = sin(i * 5 + 1) * 1.2
            p.beam((tip - .4 * (1 if left < 0 else -1), y, -.1), (tip + (.7 if left < 0 else -.7), y + .3 * sin(i), -.25 - .3 * i / 3), .07, "steel")
    rail(p, (-8.5, -1.4, 0), (-8.5, 1.4, 0))
    # Knees from the wall. They follow the curve of the lining.
    for y in (-1.25, 1.25):
        p.beam((13.2, y, -4.3), (3.8, y, -.42), .3, "steel")
        p.beam((13.2, y, -4.3), (8, y, -.42), .2, "steel")
        p.beam((13.3, y, -4.6), (13.3, y, -.3), .3, "steel")
    p.beam((10.4, -1.25, -3.1), (10.4, 1.25, -3.1), .16, "steel")
    # A short brace under the broken end on the left.
    for y in (-1.25, 1.25):
        p.beam((-6.2, y, -1.9), (-2.5, y, -.42), .2, "steel")
        p.beam((-6.2, y, -1.9), (-6.2, y, -.3), .2, "steel")
        p.beam((-6.2, y, -1.9), (-8.4, y, -.42), .16, "steel")
    p.beam((-6.2, -1.25, -1.8), (-6.2, 1.25, -1.8), .16, "steel")
    p.at()
    # Four rods from the arm of the bearing frame, and a ladder down along them.
    for x in (3.2, 7.3):
        s = (x - 10) / cos(.36)
        for side in (-1, 1):
            foot = (10 + s * cos(.36) + side * 1.42 * sin(.36), -6.8 - s * sin(.36) + side * 1.42 * cos(.36), -18.7)
            p.tube([foot, (x, -4 + side * .6, -x * .577 - .4)], .055, "steel", 8)
            p.tube([(foot[0], foot[1], -18.6), (foot[0], foot[1], -18.2)], .1, "frame", 8)
    for dx in (-.24, .24):
        p.tube([(4.4 + dx, -5.3, -18.6), (4.4 + dx, -4.9, -3.1)], .03, "steel", 6)
    for i in range(40):
        p.tube([(4.16, -5.3 + i * .01, -18.3 + i * .38), (4.64, -5.3 + i * .01, -18.3 + i * .38)], .017, "steel", 5)
    # Along the wall to the mouth.
    p.at(21.9, -30.2, -18.6, rz=pi / 2)
    walk(p, 0, 19.4, 3)
    rail(p, (-2, 1.4, 0), (17, 1.4, 0))
    for x in range(2, 20, 4):
        p.beam((x, 1.3, -.2), (x, -.3, -3.6), .2, "steel")
        p.box((x, 0, -.28), (.2, 3, .22), "frame")
    p.at()
    # The upper inspection walk and its side passage.
    p.at(28.15, -28, -7, rz=pi / 2)
    for a, b in ((-3, 15.4), (18.4, 23)):
        walk(p, a, b, 1.8)
        rail(p, (a, .82, 0), (b, .82, 0))
        for x in (0, 3, 6, 9, 12) if a < 0 else (20, 22):
            p.beam((x, .8, -.21), (x, -2.2, -3.3), .19, "steel")
            p.box((x, -.65, -.26), (.21, 3, .2), "frame")
        tip = b if a < 0 else a
        for y in (-.8, .8):
            p.beam((tip, y, -.2), (tip + (-1.8 if a < 0 else 1.8), y, -2.6), .16, "steel")
    p.box((9, -1.7, 2), (19, 1.4, 12), "fan_wall")
    p.box((21, -1.7, 5.5), (5, 1.4, 5), "fan_wall")
    p.box((22.5, -1.7, 1.5), (2, 1.4, 3), "fan_wall")
    p.box((21, -1.7, -2.2), (5, 1.4, 4.4), "fan_wall")
    # The gallery ends in a round portal with a lamp under its crown.
    p.tube([(22.3, 0, 1.9), (23.7, 0, 1.9)], 1.35, "fan_rib", 28, smooth=False)
    p.box((23, 0, .95), (1.4, 2.7, 1.9), "fan_rib")
    p.tube([(22.24, 0, 1.9), (22.32, 0, 1.9)], 1.02, "frame", 28, smooth=False)
    p.box((22.28, 0, .95), (.08, 2.04, 1.9), "frame")
    for i in range(9):
        a = pi * i / 8
        p.tube([(22.3, 1.18 * cos(a), 1.9 + 1.18 * sin(a)), (22.24, 1.18 * cos(a), 1.9 + 1.18 * sin(a)), (22.2, 1.18 * cos(a), 1.9 + 1.18 * sin(a))], [.08, .07, .01], "brass", 8)
    p.tube([(22.12, 0, 2.55), (22.12, 0, 2.3)], .09, "lamp", 10)
    # Riveted straps up the wall between the lamps, leaning with the curve of the bore.
    for x in (2.6, 9.5, 14.6):
        p.box((x, -.93, 2.6), (1.1, .16, 11), "fan_rib")
        p.box((x, -.86, 2.6), (.3, .12, 11), "frame")
        for k in range(13):
            for s in (-.38, .38):
                p.tube([(x + s, -.86, k * .85 - 2.3), (x + s, -.8, k * .85 - 2.3), (x + s, -.76, k * .85 - 2.3)], [.085, .07, .01], "brass", 8)
    for z in (2.72, 2.86):
        p.tube([(-.4, -.93, z), (23, -.93, z)], .035, "frame", 8)
    # Return around the outside of the rotor via a lined side bore.
    p.at(29.05, -8, -7)
    walk(p, 0, 6.35, 3)
    p.box((3.18, 0, 3.55), (6.36, 3, 1.1), "fan_wall")
    p.box((3.18, 0, -.85), (6.36, 3, 1.2), "fan_wall")
    p.box((3.18, -1.6, 1.5), (6.36, .2, 3), "fan_wall")
    p.box((1.68, 1.6, 1.5), (3.36, .2, 3), "fan_wall")
    for h in (2.55, 2.74):
        p.tube([(0, -1.36, h), (5.93, -1.36, h), (6.21, -1, h), (6.21, 14, h)], .054, "steel", 8)
    p.at(33.9, -6.5, -7, rz=pi / 2)
    walk(p, 0, 12.5, 3)
    p.box((6.25, 0, 3.2), (12.5, 3, .4), "fan_wall")
    p.box((6.25, 1.6, 1.5), (12.5, .2, 3), "fan_wall")
    p.box((4.75, -1.6, 1.5), (15.5, .2, 3), "fan_wall")
    p.box((12.5, 0, 1.5), (.2, 3.4, 3), "fan_wall")
    p.box((12.32, 0, 1.05), (.16, 1.23, 2.1), "steel")
    p.box((12.2, .44, 1), (.1, .22, .1), "brass")
    p.at()
    for x, z, y in LAMPS_IN:
        lamp(p, x, -y, z, (.75, 0))
    for y in (7.4, 1.4, -4.6):
        lamp(p, 35.1, -y, -4.75, (.35, 0))
    for x, y in ((24.2, 14), (23.9, 21)):
        lamp(p, x, -y, -16.3, (1.6, 0))
    # The gallery along the cliff, with a door into the rock.
    spots = [(27.3 + i * 4, cliff_at(27.3 + i * 4) + 1.9) for i in range(16)]
    # The rail opens where the stair arrives.
    way(p, [(x, -7, z) for x, z in spots], 1.8, [(-1,) if i != 5 else () for i in range(15)])
    front = beside([(x, -z, -7) for x, z in spots], -.9)
    across = lambda x, line: line[5][1] + (line[6][1] - line[5][1]) * (x - line[5][0]) / (line[6][0] - line[5][0])
    fence = beside([(x, -z, -7) for x, z in spots], -.82)
    rail(p, (49.6, across(49.6, fence), -7), fence[6])
    for i, ((x0, z0), (x1, z1)) in enumerate(zip(spots, spots[1:])):
        long, way_ = hypot(x1 - x0, z1 - z0), atan2(-(z1 - z0), x1 - x0)
        p.at(x0, -z0, -7, rz=way_)
        p.beam((long / 2, -.8, -.2), (long / 2, 3.1, -3.6), .16, "steel")
        p.box((long / 2, 1.1, -.26), (.2, 4, .2), "frame")
        p.at()
        if i % 2 == 0:
            # The pipe goes on into the rock.
            lamp(p, x1, -(z1 - 1.15), -4.8, (0, 1.3))
            p.tube([(x1, -z1 + 2.4, -4.5), (x1, -z1 + 3.1, -4.5)], .06, "frame", 8)
    # The landing at the top of the stair lies against the gallery.
    (ax, ay), (bx, by) = (46.8, across(46.8, front)), (49.6, across(49.6, front))
    plank(p, ((ax, -32.08, -7), (bx - .12, -32.08, -7), (bx - .12, by, -7), (ax, ay, -7)), -.03, .06, "grating")
    plank(p, ((ax, -32.2, -7), (bx, -32.2, -7), (bx - .12, -32.08, -7), (ax, -32.08, -7)), .02, .28, "steel")
    plank(p, ((bx - .12, -32.08, -7), (bx, -32.2, -7), (bx, by, -7), (bx - .12, by, -7)), .02, .28, "steel")
    rail(p, (ax, -32.12, -7), (bx - .08, -32.12, -7))
    rail(p, (bx - .08, -32.12, -7), (bx - .08, by, -7), False)
    p.at(33.3, -28.1, -7)
    p.box((0, 0, 1.2), (1.7, .5, 2.5), "frame")
    p.box((0, -.2, 1.05), (1.12, .22, 2.1), "steel")
    p.box((.4, -.34, 1.04), (.14, .14, .08), "brass")
    p.at()
    # Gangways and stairs, as `WALKS` in the game.
    way(p, BRIDGE, 1.8, [(1, -1)] * 5 + [(-1,)])
    way(p, [(20.4, -18.6, 31.2), (23.4, -18.6, 31.2)], 2, [(-1,)])
    way(p, [(23, -18.62, 30), (23, -18.62, 30.9)], .8, [(1,)])
    slope(p, (23, -18.6, 31.5), (46.8, -7, 31.5), 1.4, (1, -1))
    for x in (26, 32, 38, 44, 49):
        z = -18.6 + (min(x, 46.8) - 23) * 11.6 / 23.8
        rock = -cliff_at(x) + 1.3
        p.beam((x, -32.1, z - .1), (x, rock, z - 3.9), .18, "steel")
        p.beam((x, -32.2, z - .2), (x, rock, z - .2), .16, "frame")
    for y in (20, 23, 26):
        p.beam((-17.4, -y, -22.5), (-22, -y, -24.2), .16, "steel")
        p.beam((-17.4, -y, -22.5), (-22.6, -y, -22.5), .14, "frame")
    # Beside the cliff it stands on piles in the sea.
    path = [(x, -z, y) for x, y, z in BRIDGE]
    left, right = beside(path, .75), beside(path, -.75)
    middle = [tuple((a + b) / 2 for a, b in zip(line[1], line[2])) for line in (left, right)]
    for a, b in ((left[1], right[1]), middle, (left[2], right[2])):
        for x, y, z in (a, b):
            p.tube([(x, y, z - .2), (x, y, -34.5)], .13, "steel", 10)
            p.tube([(x, y, z - .5), (x, y, z - .2)], .2, "frame", 10, smooth=False)
        for (ax, ay, az), (bx, by, bz) in ((a, b), (b, a)):
            p.beam((ax, ay, az - .7), (bx, by, bz - 4.2), .1, "frame")
        p.beam((*a[:2], a[2] - .36), (*b[:2], b[2] - .36), .2, "frame")
    # Trusses under the two long spans.
    for (ax, ay), (bx, by), n in (((-17, 19), (-.6, 19), 5), ((-15.5, 69.03), (-34.2, 52.24), 9)):
        h = -22.4 if n == 5 else -23.6
        on = lambda t: (ax + (bx - ax) * t, -(ay + (by - ay) * t))
        for i in range(n):
            a, m, b = on(i / n), on((i + .5) / n), on((i + 1) / n)
            p.beam((*a, h - .2), (*m, h - 1.3), .1, "steel")
            p.beam((*m, h - 1.3), (*b, h - .2), .1, "steel")
            if i < n - 1:
                p.beam((*m, h - 1.3), (*on((i + 1.5) / n), h - 1.3), .12, "steel")
    # The stage stands on a block in the channel.
    p.box((1, -19, -26.95), (3.4, 3, 9), "fan_stone")
    p.box((1, -19, -22.4), (3.7, 3.3, .2), "steel")
    p.box((1, -19, -22.32), (3.2, 2.8, .06), "grating")
    rail(p, (2.62, -17.6, -22.3), (2.62, -20.42, -22.3))
    rail(p, (2.62, -20.42, -22.3), (-.7, -20.42, -22.3))
    # A ring to moor boats to, on the mole.
    p.at(-12.5, -71.9, -23.5, rz=.7)
    p.box((0, 0, .03), (1, .8, .06), "frame")
    for x in (-.4, .4):
        for y in (-.3, .3):
            p.tube([(x, y, .06), (x, y, .1), (x, y, .13)], [.06, .05, .01], "brass", 8)
    p.tube([(-.16, 0, .05), (-.16, 0, .2), (0, 0, .3), (.16, 0, .2), (.16, 0, .05)], .055, "frame", 10)
    p.tube([(.42 * cos(tau * i / 28), .12 + .42 * sin(tau * i / 28) * .95, .24 + .1 * sin(tau * i / 28)) for i in range(29)], .062, "brass", 12, caps=False)
    return p.build()


MODELS = {"fan-works-rotor": rotor, "fan-works-duct": duct, "fan-works-walks": walks}
