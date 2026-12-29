"""The solar sail of the terraces: nine petals of amber glass on a mast that turns them after the sun.

The mast stands on a plinth 1.5 m behind the hub. Its slew ring turns a yoke, and the yoke carries one axle. The sail hangs on the front end
of the axle and a counterweight on the back end, where rods hold every rib against the wind. What only shows up close is `close_`.
"""

from math import cos, pi, sin, tau

import kit
from kit import Part
from mathutils import Matrix, Vector

STEEL, FINE = "orchards_steel", "close_orchards_steel"
kit.PALETTE.update(close_orchards_steel="#8c867c", close_brass=kit.PALETTE["brass"])

PETALS, SPREAD = 9, 196 * pi / 180
HUB, MAST = 14, 1.5
# The surface draws five seams in a petal and thirteen across it. The glass bends at them, and the glazing bars lie on them.
SEAMS = [(k + .5) / 13 for k in range(13)]
ROWS, COLS = [0, *SEAMS, 1], 10
NECK, FLOOR = 11.55, 10.7


def glass(u, t):
    """A point on the sail: `u` from one edge to the other and `t` from the hub to the rim."""
    a = pi / 2 + SPREAD * (u - .5)
    bow = abs(sin(pi * u * PETALS))
    r = (1.2 + 16.5 * t) * (1 + .07 * bow * t)
    return Vector((r * cos(a), .5 * bow * t - 4.6 * t ** 1.7, HUB + .86 * r * sin(a)))


def behind(u, t, off):
    """`off` meters behind the glass, square to it."""
    e = .004
    way = (glass(u, t + e) - glass(u, max(0, t - e))).cross(glass(u + e, t) - glass(u - e, t)).normalized()
    return glass(u, t) + way * (off if way.y > 0 else -off)


def turned(p, profile, mat, sides=20):
    """Turns (radius, height) around the z axis, with a crisp edge at every corner."""
    ring = [(cos(tau * i / sides), sin(tau * i / sides)) for i in range(sides)]
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
        if r0 and r1:
            p.add([(x * r, y * r, z) for r, z in ((r0, z0), (r1, z1)) for x, y in ring],
                  [(i, (i + 1) % sides, sides + (i + 1) % sides, sides + i) for i in range(sides)], mat, True)
        else:
            r = r0 or r1
            p.add([(0, 0, z1 if r0 else z0), *((x * r, y * r, z0 if r0 else z1) for x, y in ring)], [(0, i + 1, (i + 1) % sides + 1) for i in range(sides)], mat, True)


def rod(p, a, b, r, mat=STEEL, sides=4):
    p.tube([a, b], r, mat, sides, caps=False)


def stud(p, a, b, r, mat=FINE, sides=6):
    """A bolt head or a nut that sits on something at `a`, so only its end at `b` is closed."""
    p.tube([a, b], r, mat, sides, caps=False, smooth=False)
    ring = p.verts[-sides - 1:-1]
    keep, p.matrix = p.matrix, Matrix()
    p.add(ring, [tuple(range(sides))], mat)
    p.matrix = keep


def bolts(p, count, r, z, high=.05, size=.035):
    for i in range(count):
        a = tau * (i + .5) / count
        stud(p, (r * cos(a), r * sin(a), z), (r * cos(a), r * sin(a), z + high), size)


def plate(p, outline, thick, mat=STEEL, bevel=0):
    """A flat plate in the yz plane, `thick` along x, with its edges broken by `bevel`."""
    n = len(outline)
    middle = sum((Vector(at) for at in outline), Vector((0, 0))) / n
    inner = [Vector(at) + (middle - Vector(at)).normalized() * bevel * 1.4 for at in outline]
    half = thick / 2
    layers = [(-half, inner), (bevel - half, outline), (half - bevel, outline), (half, inner)] if bevel else [(-half, outline), (half, outline)]
    verts = [(x, y, z) for x, ring in layers for y, z in ring]
    last = (len(layers) - 1) * n
    p.add(verts, [tuple(range(n))[::-1], tuple(range(last, last + n)), *((k + i, k + (i + 1) % n, k + n + (i + 1) % n, k + n + i) for k in range(0, last, n) for i in range(n))], mat)


def mast(p):
    base = lambda **turn: p.at(0, MAST, 0, **turn)
    base()
    # The plinth goes down through the paving. Its top slopes, so that rain runs off.
    corner = lambda half, cut, z: [(x * half, y * (half - cut), z) if along else (x * (half - cut), y * half, z)
                                   for x, y, along in ((1, -1, 1), (1, 1, 1), (1, 1, 0), (-1, 1, 0), (-1, 1, 1), (-1, -1, 1), (-1, -1, 0), (1, -1, 0))]
    rings = [corner(1.15, .1, -.3), corner(1.12, .1, .48), corner(1.04, .1, .55), corner(.4, .1, .6)]
    for low, high in zip(rings, rings[1:]):
        p.add(low + high, [(i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i) for i in range(8)], "orchards_concrete")
    turned(p, [(.98, .5), (.98, .66), (.6, .66)], STEEL, 24)
    for i in range(16):
        a = tau * (i + .5) / 16
        at = lambda z: (.86 * cos(a), .86 * sin(a), z)
        stud(p, at(.66), at(.674), .075, sides=8)
        stud(p, at(.674), at(.722), .052)
        stud(p, at(.722), at(.77), .026)
    # Three lengths, bolted together at the flanges.
    shaft = lambda z: .6 - .17 * (z - .66) / (NECK - .66)
    joints = [.66, 4.3, 7.9, NECK]
    for low, high in zip(joints, joints[1:]):
        turned(p, [(shaft(low), low), (shaft(high), high)], STEEL, 20)
    for z in joints[1:-1]:
        r = shaft(z)
        turned(p, [(r, z - .16), (r + .05, z - .09), (r + .15, z - .09), (r + .15, z - .008), (r + .13, z), (r + .15, z + .008), (r + .15, z + .09), (r + .05, z + .09), (r, z + .16)], STEEL, 20)
        bolts(p, 14, r + .1, z + .09)
        bolts(p, 14, r + .1, z - .09, -.045)
    for i in range(8):
        base(rz=tau * (i + .5) / 8)
        p.matrix = p.matrix @ Matrix.Rotation(pi / 2, 4, "Z")
        plate(p, [(-.56, .655), (-.9, .655), (-.9, .74), (-.6, 1.5), (-.56, 1.5)], .045, bevel=.008)
        for s in (-1, 1):
            p.tube([(s * .024, -.9, .662), (s * .024, -shaft(.67) - .004, .662), (s * .024, -shaft(1.5) - .004, 1.5)], .013, FINE, 4, caps=False)
    # Power goes down to the pumps. The box is at the height of a hand, and the steps start out of reach.
    base()
    x = shaft(1.75) + .16
    p.box((x, 0, 1.75), (.2, .38, .56), "orchards_enamel")
    p.box((x + .105, 0, 1.75), (.012, .33, .51), "orchards_enamel")
    for z in (1.58, 1.92):
        p.box((x - .14, 0, z), (.14, .26, .05), STEEL)
    p.box((x + .125, .12, 1.75), (.03, .03, .16), "close_brass")
    for y in (-.13, .13):
        for z in (1.54, 1.96):
            stud(p, (x + .11, y, z), (x + .125, y, z), .02, "close_brass")
    p.tube([(x, 0, 2.02), (x, 0, 2.2), (shaft(2.6) + .06, 0, 2.6), (shaft(FLOOR) + .06, 0, FLOOR)], .045, STEEL, 6, caps=False)
    p.tube([(x, 0, 1.48), (x, 0, .66)], .045, STEEL, 6, caps=False)
    for z, end in ((1.48, 1.42), (2.02, 2.08), (.66, .74)):
        stud(p, (x, 0, z), (x, 0, end), .07, sides=8)
    for z in (2.7, 5.2, 6.6, 9, 10.2):
        p.box((shaft(z) + .05, 0, z), (.12, .16, .05), FINE)
    # The flanges lie midway between two steps.
    for k in range(21):
        z, s, r = 3.04 + k * .36, 1 if k % 2 else -1, shaft(3.04 + k * .36)
        p.tube([(s * .16, r - .06, z), (s * .16, r + .19, z), (s * .16, r + .2, z + .04)], .016, FINE, 5)


def platform(p):
    """Where the mechanic stands to grease the ring. The steps come up through the gap in its floor."""
    p.at(0, MAST, 0)
    n, inner, outer = 24, .52, 1.85
    at = lambda i, r, z: Vector((r * cos(tau * i / n), r * sin(tau * i / n), z))
    for i in range(n):
        if not 4 <= i < 8:
            for k in range(6):
                r = inner + (outer - inner) * k / 6
                p.add([at(i, r, FLOOR), at(i, r + .17, FLOOR), at(i + 1, r + .17, FLOOR), at(i + 1, r, FLOOR)], [(0, 1, 2, 3)], STEEL)
        # The edge stands up, so that no tool rolls off.
        p.add([at(j, outer, z) for z in (FLOOR - .09, FLOOR + .1) for j in (i, i + 1)], [(0, 1, 3, 2)], STEEL, True)
    for z, r in ((FLOOR + .58, .018), (FLOOR + 1.1, .026)):
        p.tube([at(i, outer, z) for i in range(n + 1)], r, STEEL, 4, caps=False)
    for i in range(0, n, 2):
        rod(p, at(i, outer, FLOOR - .05), at(i, outer, FLOOR + 1.1), .024)
    # Two of the braced bearers stand on either side of the way up.
    for i in range(0, n, 4):
        rod(p, at(i, .44, FLOOR - 1.25), at(i, outer - .1, FLOOR - .07), .045)
        rod(p, at(i, .44, FLOOR - .05), at(i, outer, FLOOR - .05), .05)
        if i != 4:
            rod(p, at(i + 2, .44, FLOOR - .03), at(i + 2, outer, FLOOR - .03), .03)


def head(p):
    """The ring and the motor that turn it, the yoke on top, and the axle through the yoke."""
    p.at(0, MAST, 0)
    turned(p, [(.44, NECK - .45), (.7, NECK - .1), (.8, NECK - .1), (.8, NECK + .16), (.7, NECK + .16)], STEEL, 24)
    turned(p, [(.7, NECK + .2), (.84, NECK + .2), (.84, NECK + .42), (.92, NECK + .42), (.92, NECK + .54), (.88, NECK + .57), (0, NECK + .57)], STEEL, 24)
    # The race that the upper ring runs on, set back between the two.
    turned(p, [(.75, NECK + .15), (.75, NECK + .21)], STEEL, 24)
    bolts(p, 18, .8, NECK + .565)
    teeth = 44
    for i in range(teeth):
        p.at(0, MAST, NECK + .31, rz=tau * i / teeth)
        p.box((.87, 0, 0), (.08, .06, .2), FINE)
    # The motor hangs on a bracket of the part that stands still.
    p.at(1.06 * cos(-.7), MAST + 1.06 * sin(-.7), 0, rz=-.7)
    turned(p, [(0, NECK - .62), (.17, NECK - .62), (.2, NECK - .58), (.2, NECK - .02), (.13, NECK + .04), (.13, NECK + .16)], "orchards_enamel", 14)
    turned(p, [(0, NECK + .4), (.14, NECK + .4), (.17, NECK + .37), (.17, NECK + .22), (0, NECK + .22)], "close_brass", 14)
    rod(p, (0, 0, NECK + .1), (0, 0, NECK + .25), .07, "close_brass", 8)
    p.box((-.24, 0, NECK + .02), (.34, .3, .1), STEEL)
    top = NECK + .57
    p.at(0, MAST, 0)
    # Two cheeks take the axle, stiffened along their edges.
    arc = [(.46 * cos(a), HUB + .46 * sin(a)) for a in (pi * k / 8 for k in range(9))]
    for s in (-1, 1):
        p.at(s * .5, MAST, 0)
        plate(p, [(-.78, top), (.78, top), *arc], .09, bevel=.012)
        p.at(0, MAST, 0)
        p.box((s * .66, 0, top + .03), (.3, 1.5, .06), STEEL)
        for y in (-.4, .4):
            p.at(s * .545, MAST + y, 0, rz=pi / 2 if s < 0 else -pi / 2)
            plate(p, [(0, top), (.24, top), (0, top + 1.05)], .05)
        p.matrix = Matrix.Translation((0, MAST, HUB)) @ Matrix.Rotation(s * pi / 2, 4, "Y")
        turned(p, [(.34, .54), (.34, .62), (.3, .65), (0, .65)], STEEL, 16)
        turned(p, [(.17, .65), (.17, .7), (.1, .75), (0, .75)], "brass", 12)
        # The pivot goes through the cheek and into the axle.
        turned(p, [(.27, .22), (.27, .56)], STEEL, 16)
        bolts(p, 8, .25, .648, .04, .025)
    p.at(0, MAST, 0)
    p.box((0, .5, top + .55), (.95, .08, .5), STEEL)
    # From here up is back: the axle, the drum that takes the ribs, and the cast plates that balance the sail.
    p.matrix = Matrix.Translation((0, 0, HUB)) @ Matrix.Rotation(-pi / 2, 4, "X")
    turned(p, [(0, -.42), (.18, -.4), (.36, -.32), (.46, -.18)], "brass", 24)
    turned(p, [(.46, -.22), (.62, -.2), (.98, -.1), (1.04, -.04), (1.04, .52), (.96, .6), (.5, .78), (.36, 1), (.36, 1.95), (.27, 2.1), (.2, 4.35), (0, 4.35)], STEEL, 24)
    for z in (3.3, 3.55, 3.8, 4.05):
        turned(p, [(.2, z), (.56, z), (.6, z + .03), (.6, z + .18), (.56, z + .21), (.2, z + .21)], STEEL, 20)
    turned(p, [(.23, 2.72), (.36, 2.76), (.36, 2.94), (.23, 2.98)], STEEL, 16)
    bolts(p, 6, .12, 4.35)
    for i in range(12):
        a = tau * (i + .5) / 12
        stud(p, (.78 * cos(a), .78 * sin(a), -.15), (.78 * cos(a), .78 * sin(a), -.19), .045, "close_brass")
    p.at()
    for s in (-1, 1):
        # Two screw jacks tilt the axle on its pivot. Each stands inside its cheek, on one pin through the cheek and one in the collar of the axle.
        low, high = Vector((s * .33, MAST + .66, top + .14)), Vector((s * .42, 2.85, HUB - .06))
        rod(p, low, low.lerp(high, .58), .085, "orchards_enamel", 8)
        gland = low.lerp(high, .58)
        p.tube([gland, gland + (high - low).normalized() * .04], [.085, .045], "orchards_enamel", 8, caps=False)
        rod(p, gland, high, .042, sides=6)
        stud(p, Vector((s * .47, *low.yz)), Vector((s * .2, *low.yz)), .05, STEEL, 8)
        stud(p, Vector((s * .3, *high.yz)), Vector((s * .49, *high.yz)), .05, STEEL, 8)
        for at in (low, high):
            stud(p, at - Vector((s * .05, 0, 0)), at + Vector((s * .05, 0, 0)), .1, STEEL, 8)


def ribs(p):
    """Ten trusses. The front chord holds the glass, and the back one makes it stiff."""
    p.at()
    deep = lambda t: (.55 + 1.5 * t) * max(0, 1 - t / .94) + .02
    bays = 8
    for k in range(PETALS + 1):
        u = k / PETALS
        root = Vector((cos(pi / 2 + SPREAD * (u - .5)), 0, sin(pi / 2 + SPREAD * (u - .5))))
        hub = Vector((0, 0, HUB))
        front = [behind(u, t, .02) for t in ROWS[::2]] + [glass(u, 1)]
        p.tube([hub + root * .9, *front], [.15] + [.13 - .07 * i / (len(front) - 1) for i in range(len(front))], STEEL, 8, caps=False)
        node = lambda t: behind(u, t, deep(t))
        back = [node(.94 * i / bays) for i in range(bays + 1)]
        p.tube([hub + root * .9 + Vector((0, .45, 0)), *back], [.11] + [.085 - .04 * i / bays for i in range(bays + 1)], STEEL, 6, caps=False)
        for i in range(bays):
            mid = behind(u, .94 * (i + .5) / bays, .02)
            rod(p, back[i], mid, .032)
            if i < bays - 1:
                rod(p, mid, back[i + 1], .032)
        tip = glass(u, 1)
        out = (tip - glass(u, .97)).normalized()
        p.tube([tip - out * .05, tip + out * .12, tip + out * .2], [.1, .1, .04], "brass", 8)
        # The rod from the king post, with the turnbuckle that sets it.
        way = Vector((cos(pi / 2 + SPREAD * (u - .5)), 0, sin(pi / 2 + SPREAD * (u - .5))))
        a, b = hub + Vector((0, 2.85, 0)) + way * .34, node(.94 * 5 / bays)
        rod(p, a, b, .028)
        p.tube([a.lerp(b, .1), a.lerp(b, .115), a.lerp(b, .15), a.lerp(b, .165)], [.03, .06, .06, .03], FINE, 6)


def panes(p):
    p.at()
    for k in range(PETALS):
        us = [(k + c / COLS) / PETALS for c in range(COLS + 1)]
        n = COLS + 1
        p.add([glass(u, t) for t in ROWS for u in us], [(r * n + c, r * n + c + 1, r * n + n + c + 1, r * n + n + c) for r in range(len(ROWS) - 1) for c in range(COLS)],
              "orchards_amber", True, [(u, t) for t in ROWS for u in us])
        p.tube([glass(u, 1) for u in us], .06, STEEL, 6, caps=False)
        p.tube([glass(u, 0) for u in us[::2]], .05, STEEL, 4, caps=False)
        for c in range(1, COLS, 2):
            p.tube([glass(us[c], t) for t in [*SEAMS[::2], 1]], .024, FINE, 3, caps=False)
        for t in SEAMS[1::2]:
            p.tube([glass(u, t) for u in us], .03, FINE, 3, caps=False)
    # A clamp holds the bars wherever they cross a rib.
    for k in range(PETALS + 1):
        for t in SEAMS[1::2]:
            at, on = behind(k / PETALS, t, -.05), behind(k / PETALS, t, .1)
            side = (glass(k / PETALS + .002, t) - glass(k / PETALS - .002, t)).normalized() * .16
            p.beam(at.lerp(on, .5) - side, at.lerp(on, .5) + side, .2, FINE)


def solar_fan():
    p = Part("solar_fan")
    mast(p)
    platform(p)
    head(p)
    ribs(p)
    panes(p)
    return p.build()
