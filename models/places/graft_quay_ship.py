"""Graft Quay's tree carrier. X points to the bow, Z up from the grab rail."""

from math import atan2, cos, pi, sin, sqrt, tau
from random import Random

from kit import PALETTE, Part, rounded_path
from mathutils import Vector
from places.baths import rivet

PALETTE.update(ship_red="#c63d22", ship_ivory="#ded2b5", ship_tape="#b39d77", ship_rail="#e4b263", ship_frame="#485256")
SIDES = (-1, 1)
TUBS = (-4.2, 0, 4.2)
RED, FRAME, GOLD = "ship_red", "ship_frame", "ship_rail"


def envelope(p):
    # Sixteen gores. A little slack across the seams and between successive hoops.
    rows, sides = 40, 64
    verts, faces, mats = [], [], []
    for i in range(rows + 1):
        angle = (i / rows - .5) * pi
        x = 14.5 * sin(angle)
        for j in range(sides):
            a = tau * j / sides
            r = cos(angle) * (5.25 + .12 * abs(sin(j * pi / 4)) + .055 * abs(sin(i * pi / 4)))
            verts.append((x, r * cos(a), 14.2 + r * sin(a)))
    for i in range(rows):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
            mats.append("ship_tape" if (i // 4, j // 4) in {(2, 9), (4, 12), (7, 10), (6, 3), (8, 14), (3, 0)} else "ship_ivory")
    p.add(verts, faces, mats, True)
    # Bias-cut tape follows the cloth even where it bellies away from a hoop.
    def tape(points, across, mat):
        strip = []
        for x, y, z in points:
            radial = Vector((x / 7.3, y, z - 14.2)).normalized()
            side = Vector((0, 14.2 - z, y)).normalized()
            width = side if across else side.cross(radial)
            strip.extend(Vector((x, y, z)) + radial * .014 + width * d for d in (-.03, .03))
        p.add(strip, [(i, i + 1, i + 3, i + 2) for i in range(0, len(strip) - 2, 2)], mat, True)
    for j in range(0, sides, 4):
        tape(verts[j::sides][1:-1], True, "ship_tape")
    for i in range(4, rows, 4):
        hoop = verts[i * sides:(i + 1) * sides]
        if i in (8, 12, 28, 32):
            p.tube(hoop + [hoop[0]], .052, FRAME, 5, caps=False)
        else:
            tape(hoop + [hoop[0]], False, "ship_tape")
    for s in SIDES:
        p.tube([(s * x, 0, 14.2) for x in (14.19, 14.28, 14.51, 14.72)], [1.12, 1.09, .54, .16], FRAME, 32)
        p.tube([(s * x, 0, 14.2) for x in (14.66, 15.13)], [.21, .045], GOLD, 12)
    # Fabric tail fins held between swept spars.
    for i in range(4):
        p.at(0, 0, 14.2, rx=i * pi / 2)
        outline = [(-14.36, 0, .75), (-9.9, 0, 3.77), (-13.2, 0, 5.12), (-14.8, 0, 5.12)]
        p.add(outline[:3] + [(-14.4, 0, 5.12)], [(0, 1, 2, 3)], "ship_ivory")
        p.tube(outline[1:] + [outline[0]], .059, FRAME, 6)
        p.tube([outline[0], outline[2]], .025, "ship_tape", 5)
        p.add([outline[0], (-14.4, 0, 5.12), outline[3]], [(0, 1, 2)], RED)
    p.at()


def suspension(p):
    # An oval keel just outside the envelope, tied into the load bands.
    def keel(a):
        return (8.52 * cos(a), 3.18 * sin(a), 9.43)
    p.tube([keel(tau * i / 56) for i in range(57)], .093, FRAME, 8, caps=False)
    for i in range(12):
        x, y, z = keel(i * tau / 12)
        p.tube([(x, y, z), (x, y, 10.14)], [.073, .12], FRAME, 7)
        p.tube([(x, y, 9.83), (x, y, 9.99)], [.13, .31], "ship_tape", 8)
    for s in SIDES:
        for d in SIDES:
            shoe = (s * 5.95, d * 2.42, 2.17)
            for anchor in [(s * 11.73, d * 2.18, 12.04), keel((pi if s < 0 else 0) + s * d * pi / 4)]:
                p.tube([shoe, anchor], .037, FRAME, 6)
                p.tube([Vector(shoe).lerp(Vector(anchor), t) for t in (.03, .075, .081, .15, .154, .19)],
                       [.058, .06, .095, .095, .057, .057], "polished", 7)
            p.box(shoe, (.36, .25, .34), FRAME)
            p.tube([(s * 2.1, d * 2.42, 2.21), keel(atan2(d * 8.25, s * 2.1))], .046, FRAME, 6)
    # Telescoping beams carry hoists out over the port side. Hooks are wound up for the passage.
    for x in TUBS:
        out = 3.18 * sqrt(1 - (x / 8.52) ** 2)
        for d in SIDES:
            p.tube([(x, d * out, 9.43), (x, d * 2.5, 8.02)], .064, FRAME, 6)
            p.box((x, d * 2.5, 8.02), (.28, .2, .37), FRAME)
        p.box((x, 0, 8.06), (.18, 5.25, .22), FRAME)
        p.box((x, .42, 7.9), (.13, 5.1, .105), "polished")
        p.box((x, 0, 7.75), (.47, .46, .24), RED)
        p.tube([(x - .31, 0, 7.64), (x + .31, 0, 7.64)], .145, FRAME, 10)
        for d in SIDES:
            p.tube([(x + d * .14, 0, 7.62), (x + d * .06, 0, 7.3)], .018, FRAME, 5)
        p.tube([(x - .09, 0, 7.28), (x + .09, 0, 7.28)], .11, GOLD, 9)
        p.tube([(x + .096 * sin(i * .54), 0, 7.1 + .108 * cos(i * .54)) for i in range(10)], .029, FRAME, 5)


def deck(p):
    # The top is caulked timber. Folded steel edge channels wrap around the clipped corners.
    rim = [(6.2, -2.5), (7, -1.7), (7, 1.7), (6.2, 2.5), (-6.2, 2.5), (-7, 1.7), (-7, -1.7), (-6.2, -2.5)]
    p.add([(x, y, 2.2) for x, y in rim], [tuple(range(8))], "ship_deck")
    p.add([(x, y, 2.06) for x, y in rim], [tuple(reversed(range(8)))], RED)
    for (x, y), (u, v) in zip(rim, rim[1:] + rim[:1]):
        length = ((u - x)**2 + (v - y)**2)**.5
        p.at(x, y, rz=atan2(v - y, u - x))
        for z, w, h in [(2.03, .062, .34), (1.864, .15, .037), (2.202, .17, .046)]:
            p.box((length / 2, 0, z), (length, w, h), RED)
        count = round(length / 1.55)
        for i in range(count):
            at = i * length / count
            p.box((at, -.053, 2.03), (.14, .045, .29), RED)
            rivet(p, [(at, -.078, z) for z in (1.956, 2.108)], (0, -1, 0), .028, FRAME)
            p.box((at, .063, 2.282), (.126, .126, .156), FRAME)
            p.tube([(at, .063, 2.3), (at, .063, 3.26)], .037, FRAME, 7)
            p.tube([(at, .063, 3.18), (at, .063, 3.27)], .056, RED, 7)
        for z, r, mat in [(2.71, .019, FRAME), (3.26, .042, RED)]:
            p.tube([(-.055, .063, z), (length + .055, .063, z)], r, mat, 7)
    p.at()
    # Open Warren trusses with stiffened crossheads at the two pickups.
    for s in SIDES:
        y = s * 1.72
        p.box((0, y, 1.64), (11.95, .17, .112), RED)
        p.box((0, y, 2), (12.48, .14, .126), RED)
        for i in range(-5, 6):
            x = 1.09 * i
            for d in SIDES:
                p.beam((x, y, 1.65), (x + d * .54, y, 2), .098, RED)
            p.box((x, y + s * .065, 1.72), (.28, .06, .22), RED, 1.5)
            rivet(p, [(x + d * .09, y + s * .104, 1.72) for d in SIDES], (0, s, 0), .033, FRAME)
        for z in (1.91, 2.028):
            p.box((0, s * .59, z), (13.9, .17, .044), RED)
        p.box((0, s * .59, 1.97), (13.9, .045, .123), RED)
    for i in range(-5, 6):
        x = i * 1.09
        p.box((x, 0, 1.967), (.115, 5, .19), RED)
        p.box((x, 0, 1.864), (.225, 5, .035), RED)
        rivet(p, [(x, d * y, 1.84) for d in SIDES for y in (.48, .71, 2.36)], (0, 0, -1), .031, FRAME)
        for y in SIDES:
            p.beam((x, y * 1.7, 1.64), (x, y * 2.43, 1.93), .114, RED)
    for s in SIDES:
        p.box((s * 5.5, 0, 1.707), (.25, 3.55, .29), RED)
        p.box((s * 5.5, 0, 1.558), (.39, 3.57, .051), FRAME)
        for d in SIDES:
            p.beam((s * 5.5, d * 1.69, 1.61), (s * 6.93, d * 1.47, 1.96), .165, RED)
            p.beam((s * 5.5, d * .11, 1.01), (s * 5.5, d * 1.39, 1.55), .119, FRAME)
            p.box((s * 5.5, d * 1.39, 1.504), (.32, .32, .08), FRAME)
            rivet(p, [(s * 5.5 + e * .11, d * 1.39, 1.45) for e in SIDES], (0, 0, -1), .039, "polished")


def grab(p):
    p.tube([(-5.22, 0, 0), (5.22, 0, 0)], .098, GOLD, 20)
    for s in SIDES:
        p.tube(rounded_path([(s * 5.14, 0, 0), (s * 5.5, 0, 0), (s * 5.5, 0, 1.55)], .273), .116, FRAME, 12)
        p.tube([(s * x, 0, 0) for x in (5.06, 5.09, 5.22, 5.25)], [.099, .132, .132, .115], "polished", 16)
        for z, r, h, mat in [(.33, .139, .074, "polished"), (.92, .153, .24, FRAME), (1.41, .162, .14, RED), (1.49, .284, .095, FRAME)]:
            p.tube([(s * 5.5, 0, z - h / 2), (s * 5.5, 0, z + h / 2)], r, mat, 12)
        rivet(p, [(s * 5.5 + .206 * cos(i * tau / 6), .206 * sin(i * tau / 6), 1.437) for i in range(6)], (0, 0, -1), .035, "polished")


def ship():
    p = Part("gondola")
    deck(p)
    grab(p)
    p.build()
    p = Part("lift")
    envelope(p)
    suspension(p)
    p.build()


MODELS = {"graft-quay-ship": ship}
