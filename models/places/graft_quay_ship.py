"""Graft Quay's tree carrier. X points to the bow, Z up from the grab rail."""

from math import atan2, cos, hypot, pi, sin, sqrt, tau
from random import Random

from kit import PALETTE, Part, rounded_path
from mathutils import Vector
from places.baths import rivet

PALETTE.update(ship_red="#c63d22", ship_ivory="#ded2b5", ship_tape="#b39d77", ship_rail="#ffc464", ship_frame="#485256")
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
    def tape(points, across):
        strip = []
        for x, y, z in points:
            radial = Vector((x / 7.3, y, z - 14.2)).normalized()
            side = Vector((0, 14.2 - z, y)).normalized()
            width = side if across else side.cross(radial)
            strip.extend(Vector((x, y, z)) + radial * .014 + width * d for d in (-.03, .03))
        p.add(strip, [(i, i + 1, i + 3, i + 2) for i in range(0, len(strip) - 2, 2)], "ship_tape", True)

    for j in range(0, sides, 4):
        tape(verts[j::sides][1:-1], True)
    for i in range(4, rows, 4):
        hoop = verts[i * sides:(i + 1) * sides]
        if i in (8, 12, 28, 32):
            p.tube(hoop + [hoop[0]], .052, FRAME, 5, caps=False)
        else:
            tape(hoop + [hoop[0]], False)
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
            for anchor in [(s * 11.73, d * 2.18, 12.04), keel(atan2(d, s))]:
                p.tube([shoe, anchor], .04, FRAME, 6)
                p.tube([Vector(shoe).lerp(Vector(anchor), t) for t in (.947, .96, .99, 1)], [.042, .072, .073, .154], FRAME, 7)
                p.tube([Vector(shoe).lerp(Vector(anchor), t) for t in (.03, .075, .081, .15, .154, .19)],
                       [.058, .06, .095, .095, .057, .057], "polished", 7)
            p.box(shoe, (.36, .25, .34), FRAME)
            stay = [(s * 2.1, d * 2.42, 2.21), keel(atan2(d * 8.25, s * 2.1))]
            p.tube(stay, .046, FRAME, 6)
            p.box(stay[0], (.23, .17, .35), FRAME)
            rivet(p, [(s * 2.1, d * 2.51, 2.29)], (0, d, 0), .039, "polished")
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
        length = hypot(u - x, v - y)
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
        p.stone((0, y, 1.64), (5.98, .091, .062), RED, cuts=0, worn=.1)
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
        p.box((x, 0, 1.963), (.115, 4.97, .193), RED)
        p.stone((x, 0, 1.864), (.114, 2.484, .024), RED, cuts=0, worn=.16)
        rivet(p, [(x, d * y, 1.84) for d in SIDES for y in (.48, .71, 2.36)], (0, 0, -1), .031, FRAME)
        for y in SIDES:
            p.beam((x, y * 1.7, 1.64), (x, y * 2.43, 1.93), .114, RED)
    # Control lines run under the crossbeams, held clear of the hook sockets.
    for s in SIDES:
        p.tube(rounded_path([(6.48, s * .26, 2.11), (6.48, s * .26, 1.77), (5.99, s * .96, 1.77),
                             (-5.97, s * .96, 1.77), (-6.55, s * 1.27, 1.77), (-6.55, s * 1.27, 2.1)], .13, 3), .04, FRAME, 8)
        for x in range(-4, 5, 2):
            at = 1.09 * x
            p.stone((at, s * .96, 1.786), (.056, .084, .071), "polished", cuts=0, worn=.17)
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
        # A raised weld and a turned sleeve protect the bend.
        for z in (.387, .787, 1.059):
            p.tube([(s * 5.5, 0, z + h) for h in (-.015, 0, .015)], [.116, .128, .116], FRAME, 12, caps=False)
        p.tube([(s * x, 0, 0) for x in (5.06, 5.09, 5.22, 5.25)], [.099, .132, .132, .115], "polished", 16)
        for z, r, h, mat in [(.33, .139, .074, "polished"), (.92, .153, .24, FRAME), (1.41, .162, .14, RED), (1.49, .284, .095, FRAME)]:
            p.tube([(s * 5.5, 0, z - h / 2), (s * 5.5, 0, z + h / 2)], r, mat, 12)
        rivet(p, [(s * 5.5 + .206 * cos(i * tau / 6), .206 * sin(i * tau / 6), 1.437) for i in range(6)], (0, 0, -1), .035, "polished")


def tubs(p):
    rng = Random(38)
    for x in TUBS:
        p.at(x, 0, 2.2)
        p.box((0, 0, .125), (1.92, 1.92, .12), "orchards_timber")
        p.box((0, 0, .716), (1.79, 1.79, 1.095), "orchards_soil")
        for d in SIDES:
            p.box((0, .74 * d, .048), (1.94, .17, .087), "orchards_timber")
        for i in range(4):
            p.at(x, 0, 2.2, rz=i * pi / 2)
            for j in range(8):
                mat = "orchards_pine" if rng.random() < .8 else "orchards_timber"
                p.stone(((j - 3.5) * .226, -.925, .704), (.112, .039, .541 + rng.uniform(-.01, .01)), mat, cuts=0, worn=.1)
            p.stone((.911, -.911, .72), (.077, .077, .578), "orchards_timber", cuts=0, worn=.085)
            p.stone((0, -.927, 1.26), (.852, .07, .048), "orchards_pine", cuts=0, worn=.13)
            for z in (.298, 1.078):
                p.box((0, -.99, z), (2, .021, .081), FRAME)
                rivet(p, [(u, -1.008, z) for u in (-.91, -.34, .34, .91)], (0, -1, 0), .025, "polished")
            # A rope sling on each corner runs down to a horn on the deck.
            p.box((.91, -1.008, 1.078), (.176, .052, .14), FRAME)
            p.tube([(.91, -1.025, 1.078), (.91, -1.105, 1.078)], .057, GOLD, 8)
            p.box((1.13, -1.16, .03), (.255, .153, .056), FRAME)
            p.tube([(1.13, -1.16, .03), (1.13, -1.16, .135)], .048, FRAME, 7)
            p.tube([(.994, -1.16, .16), (1.13, -1.16, .13), (1.267, -1.16, .16)], [.02, .043, .02], "polished", 7)
            p.tube([(.834, -1.068, 1.067), (.851, -1.068, 1.128), (.907, -1.068, 1.158), (.969, -1.068, 1.132),
                    (.99, -1.068, 1.093), (.98, -1.084, .943), (1.133, -1.145, .246),
                    (1.196, -1.16, .106), (1.17, -1.218, .082), (1.092, -1.21, .083), (1.068, -1.16, .11),
                    (1.067, -1.145, .246), (.914, -1.084, .943), (.834, -1.068, 1.067)], .024, "rope", 6, caps=False)
            for x0, y0, z in ((1.1, -1.145, .246), (.947, -1.084, .943)):
                p.tube([(x0 + .058 * cos(i * pi / 4), y0 + .03 * sin(i * pi / 4), z + .003 * (i - 12)) for i in range(25)], .013, "rope", 4, caps=False)
    p.at()


def helm(p):
    p.at(6.4, 0, 2.2)
    p.stone((0, 0, .09), (.305, .477, .086), FRAME, cuts=0, worn=.12)
    p.box((0, 0, .644), (.45, .74, 1), RED, 1.15)
    p.stone((0, 0, 1.17), (.311, .534, .074), RED, cuts=0, worn=.23)
    for d in SIDES:
        rivet(p, [(.23 * d, u * .405, .174) for u in SIDES], (0, 0, 1), .033, "polished")
        rivet(p, [(.245 * d, u * .46, 1.244) for u in SIDES], (0, 0, 1), .017, "polished")
        for z in (.43, .5, .57, .64):
            p.box((0, d * (.378 + z * .052), z), (.263, .025, .022), FRAME)
        p.tube([(.05, .37 * d, 1.21), (.05, .37 * d, 1.295)], .082, FRAME, 10)
        p.tube([(.05, .37 * d, 1.28), (.03 + d * .069, .37 * d, 1.5)], .021, "polished", 7)
        p.blob((.03 + d * .069, .37 * d, 1.52), (.048, .048, .072), "orchards_timber", rings=5, sides=8)
    # Compass under a brass hood and a spoked wheel on the aft face.
    p.tube([(0, 0, 1.241), (0, 0, 1.303), (0, 0, 1.351)], [.195, .184, .165], GOLD, 16)
    p.tube([(0, 0, 1.346), (0, 0, 1.36)], .143, FRAME, 20)
    for i in range(8):
        a = i * pi / 4
        p.tube([(.1 * cos(a), .1 * sin(a), 1.361), (.13 * cos(a), .13 * sin(a), 1.361)], .006, "ship_ivory", 4)
    p.tube([(-.1, 0, 1.366), (.1, 0, 1.366)], [.023, .004], RED, 5)
    p.tube([(-u, 0, 1) for u in (.21, .36, .46, .49)], [.127, .083, .101, .077], GOLD, 12)
    rim = [(-.412, .32 * cos(i * tau / 32), 1 + .32 * sin(i * tau / 32)) for i in range(33)]
    p.tube(rim, .034, "orchards_timber", 8, caps=False)
    for point in rim[:-1:4]:
        p.tube([(-.412, 0, 1), point], .017, "polished", 6)
    p.at(-6.19, -.35, 2.2)
    # One working end is made fast around the bollard.
    p.stone((0, 0, .059), (.31, .165, .056), FRAME, cuts=0, worn=.1)
    for s in SIDES:
        p.tube([(s * .155, 0, .102), (s * .155, 0, .344), (s * .161, 0, .379)], [.083, .077, .113], FRAME, 10)
    coil = []
    for i in range(145):
        a = -tau * i / 24
        r = .147 + .00194 * i
        coil.append((r * cos(a), 1 + r * sin(a), .024))
    p.tube(coil + [(.415, .62, .028), (.272, .04, .141), (.236, -.092, .17), (-.197, -.101, .17),
                   (-.269, -.013, .178), (-.216, .089, .18), (.179, .11, .21), (.26, .013, .206)], .023, "rope", 6)
    p.at()


def propellers(p):
    # Curved lips on short ducts. The motor sits on three fixed spokes ahead of the blades.
    for d in SIDES:
        p.at(-7.52, d * 2.48, 3.18)
        for y in (.98, 1.56):
            p.beam((.26, -d * .57, -.58), (.76, -d * y, -1.169), .122, FRAME)
            p.box((.766, -d * y, -1.14), (.194, .204, .215), FRAME)
        p.tube([(-.28, 0, 0), (-.21, 0, 0), (.2, 0, 0), (.28, 0, 0)], [.843, .896, .896, .843], RED, 32, caps=False)
        p.tube([(.28, 0, 0), (-.28, 0, 0)], .814, FRAME, 32, caps=False)
        for s in SIDES:
            p.tube([(s * .272, .832 * cos(i * tau / 32), .832 * sin(i * tau / 32)) for i in range(33)], .041, "polished", 6, caps=False)
        p.tube([(-.18, 0, 0), (.217, 0, 0), (.38, 0, 0)], [.108, .17, .05], FRAME, 12)
        for i in range(3):
            p.tube([(.2, 0, 0), (.2, .84 * cos(tau * i / 3), .84 * sin(tau * i / 3))], .045, FRAME, 6)
    p.at()
    rotor = Part("propeller")
    for i in range(4):
        rotor.at(rx=i * pi / 2)
        rotor.add([(-.065, -.046, .086), (.054, .062, .086), (.04, .178, .56), (0, .16, .767),
                   (-.036, .07, .78), (-.068, -.044, .53)], [(0, 1, 2, 5), (2, 3, 4, 5)], "polished", True)
    rotor.tube([(-.25, 0, 0), (-.147, 0, 0), (-.052, 0, 0)], [.05, .152, .143], "polished", 12)
    rotor.build().location = (-7.52, 2.48, 3.18)


def windsock(p):
    p.at(6.79, -1.63, 2.2)
    p.tube([(0, 0, 0), (0, 0, 2.98)], [.05, .027], FRAME, 8)
    p.tube([(0, 0, 2.737), (0, 0, 2.912)], .047, GOLD, 8)
    p.at()
    sock = Part("windsock")
    for s in SIDES:
        sock.tube([(0, 0, 0), (-.32, 0, s * .225)], .011, FRAME, 5)
    # Adjacent stripes share the same rim as the cloth curves away.
    verts, faces, mats = [], [], []
    for i in range(11):
        r = .225 - .013 * i
        for j in range(12):
            a = j * tau / 12
            verts.append((-.32 - .16 * i, .06 * sin(.85 * i) + r * sin(a), -.003 * i * i + r * cos(a)))
            if i < 10:
                u, v = 12 * i + j, 12 * i + (j + 1) % 12
                faces.append((u, v, v + 12, u + 12))
                mats.append(RED if i // 2 % 2 == 0 else "ship_ivory")
    sock.add(verts, faces, mats, True)
    sock.build().location = (6.79, -1.63, 5.04)


def ship():
    p = Part("gondola")
    deck(p)
    grab(p)
    tubs(p)
    helm(p)
    propellers(p)
    windsock(p)
    p.build()
    p = Part("lift")
    envelope(p)
    suspension(p)
    p.build()


MODELS = {"graft-quay-ship": ship}
