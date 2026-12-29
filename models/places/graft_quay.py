"""Graft Quay around the middle of its trunk. X goes east, Y goes north (-Z in the game), and Z is height above the sea datum. The numbers follow graft-quay.ts."""
from math import cos, hypot, pi, sin, sqrt, tau
from random import Random

import kit
from kit import Part, bezier, rounded_path
from mathutils import Vector
from places.orchards import leaf

kit.PALETTE.update(quay_cast="#a89c88", quay_concrete="#b0a591", quay_paving="#a3957f", quay_yellow="#c08a1e", quay_steel="#7f7a70", quay_amber="#d08a22", quay_tub="#8d6a45", quay_tub_old="#82766a", quay_tub_new="#a88258", quay_clay="#a8603c", quay_joint="#4a453d", quay_soil="#5a4230", quay_wax="#d9c48c", quay_enamel="#66785a", quay_bright="#a39a88", quay_lime="#b9b3a2", quay_recast="#857c6e", quay_shadow="#3f5148", quay_blade="#77777a", quay_red="#8c3324")
SIDES = (-1, 1)
STREET, FORK, UNDER, TOP = -23.86, 16, 38.7, 40
# The deck: west, east, south and north.
WEST, EAST, SOUTH, NORTH = -12.4, 12, -9, 9
HATCH = (-11.3, -8.2, -3.4, 3.6)


def ring(p, spots, mat, smooth=False):
    """Skin over a row of outlines that all have as many corners."""
    n = len(spots[0])
    verts = [v for outline in spots for v in outline]
    p.add(verts, [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(spots) - 1) for k in range(n)], mat, smooth)


def outline(x, y, z, wide, deep, cut):
    """A rectangle with cut corners, counterclockwise."""
    a, b = wide / 2, deep / 2
    return [(x + dx, y + dy, z) for dx, dy in ((a, -b + cut), (a, b - cut), (a - cut, b), (-a + cut, b), (-a, b - cut), (-a, -b + cut), (-a + cut, -b), (a - cut, -b))]


def branch(z):
    """The same sweep as branchAt() in graft-quay.ts."""
    t = max(0, min(1, (z - FORK) / (UNDER - FORK)))
    out = 1 - sqrt(1 - t * t)
    return 4.2 + 4 * out, 3.1 + 3.7 * out, 2.6 + 1.6 * out, 2.6 + 1.2 * out


def disc(p, at, way, r, mat, sides=8):
    """A flat round spot that faces `way`, a hair off the surface."""
    way = Vector(way)
    side = way.orthogonal().normalized()
    up = way.cross(side)
    p.add([Vector(at) + way * .006 + (side * cos(k * tau / sides) + up * sin(k * tau / sides)) * r for k in range(sides)], [tuple(range(sides))], mat)


def bolt(p, at, way, r=.028, mat="quay_steel"):
    way = Vector(way)
    p.tube([Vector(at), Vector(at) + way * .03], r, mat, 6, smooth=False)


def trunk():
    """One shaft, cast in lifts of 2.5 m, that opens into four branches. The cones of the formwork ties stay as small round holes."""
    p = Part("graft_quay_trunk")
    lifts = 16
    p.box((0, 0, STREET + .2), (12, 9.8, 1), "quay_concrete", .97)
    outlines = []
    for i in range(lifts):
        a, b = STREET + (FORK - STREET) * i / lifts, STREET + (FORK - STREET) * (i + 1) / lifts
        # Every lift bulges a finger's width over the one below, as fresh concrete leans on its forms.
        out = .03 if i % 3 == 1 else 0
        for z, k in ((a + .03, -.05), (a + .06, out), (b - .04, out), (b, -.05)):
            outlines.append(outline(0, 0, z, 11 + k, 8.8 + k, .55))
        for z in (a + .55, b - .55):
            for x in (-3.9, -1.3, 1.3, 3.9):
                for s in SIDES:
                    disc(p, (x, s * (4.4 + out / 2), z), (0, s, 0), .032, "quay_joint")
            for y in (-2.6, 0, 2.6):
                for s in SIDES:
                    disc(p, (s * (5.5 + out / 2), y, z), (s, 0, 0), .032, "quay_joint")
    ring(p, outlines, "quay_cast")
    # The floor of the fork falls towards a drain in the middle.
    rim = outline(0, 0, FORK, 11 - .05, 8.8 - .05, .55)
    p.add([*rim, (0, 0, FORK - .02)], [(k, (k + 1) % 8, 8) for k in range(8)], "quay_concrete")
    p.box((0, 0, FORK), (.5, .5, .03), "grating")
    slices = 22
    levels = [FORK - .4] + [FORK + (UNDER - FORK) * sin(k / slices * pi / 2) for k in range(1, slices + 1)]
    for sx in SIDES:
        for sy in SIDES:
            outlines = []
            for n, z in enumerate(levels):
                x, y, wide, deep = branch(z)
                for dz, k in ((0, 0),) if n % 3 or n == 0 else ((-.03, 0), (-.012, -.05), (.012, -.05), (.03, 0)):
                    outlines.append(outline(sx * x, sy * y, z + dz, wide + k, deep + k, .28))
            ring(p, outlines, "quay_cast")
            # A cove at the foot, where the cracks would start. It runs around the two inner sides, and the outer ones stay flush with the shaft.
            x, y, wide, deep = branch(FORK)
            cove = []
            for k in range(8):
                a = k / 7 * pi / 2
                d, h = .9 * (1 - sin(a)) - .004, .9 * (1 - cos(a))
                cove.append(outline(sx * (x - d / 2), sy * (y - d / 2), FORK + h, wide + d, deep + d, .28 + d * .55))
            ring(p, cove, "quay_cast", True)
            # A capital spreads the load under the slab.
            x, y, wide, deep = branch(UNDER)
            p.box((sx * x, sy * y, UNDER - .1), (wide + .3, deep + .3, .2), "quay_concrete")
    # The pump room behind the street door lifts water to the trees.
    p.box((1.2, -4.95, STREET + 1.62), (1.5, .12, 2.3), "quay_enamel")
    p.box((1.2, -5.0, STREET + 1.58), (1.12, .08, 2.12), "door_green")
    for z in (.95, 1.55, 2.2):
        p.box((1.2, -5.05, STREET + z), (.96, .03, .06), "quay_enamel")
    p.tube([(1.62, -5.06, STREET + 1.5), (1.62, -5.14, STREET + 1.5), (1.5, -5.14, STREET + 1.5)], .016, "brass", 6)
    p.box((1.2, -5.2, STREET + .28), (1.5, .5, .5), "quay_concrete")
    p.box((1.2, -5.5, STREET + .08), (1.5, .4, .28), "quay_concrete")
    p.tube([(1.2, -4.9, STREET + 3.05), (1.2, -5.2, STREET + 3.2), (1.2, -5.35, STREET + 3.1)], .025, "steel", 6)
    p.tube([(1.2, -5.35, STREET + 3.12), (1.2, -5.35, STREET + 2.98)], [.05, .2], "quay_enamel", 12)
    p.blob((1.2, -5.35, STREET + 2.96), (.07, .07, .07), "lamp", rings=5, sides=8)
    p.emit((1.2, -5.5, STREET + 2.7), 4.5, 2.4)
    # The riser and the drain share brackets on the east side, and follow the branch up to the deck.
    for y, r, mat, joints in ((-.6, .13, "quay_enamel", 3), (.1, .085, "quay_steel", 4)):
        path = [(5.72, y, STREET + .7), (5.72, y, FORK + .5), (5.72, y, 33), (6.2, y, 37), (6.2, y, UNDER + .6)]
        p.tube(rounded_path(path, 1.2), r, mat, 12)
        for k in range(1, 14):
            z = STREET + .7 + k * joints
            if z < 32:
                p.tube([(5.72, y, z - .07), (5.72, y, z + .07)], r + .04, mat, 12)
    for k in range(18):
        z = STREET + 1.8 + k * 2.2
        if z < FORK:
            p.box((5.56, -.25, z), (.12, 1.15, .1), "quay_steel")
            for y in (-.78, .28):
                bolt(p, (5.62, y, z), (1, 0, 0))
    # Above the fork the pipes stand free, so struts hold them to the eastern branches.
    for z in (20, 25, 30):
        x, y, wide, deep = branch(z)
        p.beam((5.62, -y + deep / 2, z), (5.62, y - deep / 2, z), .11, "quay_steel")
    return p.build()


def deck():
    """The slab: an edge beam all around, and ribs in between that leave coffers underneath."""
    p = Part("graft_quay_deck")
    fascia = [(0, TOP - .1), (.0, TOP - .55), (-.06, TOP - .58), (-.06, TOP - .63), (0, TOP - .66), (0, UNDER + .22), (-.22, UNDER), (-.62, UNDER), (-.7, TOP - .72)]
    top = []
    for out, z in fascia:
        top.append([(WEST - out, SOUTH - out, z), (EAST + out, SOUTH - out, z), (EAST + out, NORTH + out, z), (WEST - out, NORTH + out, z)])
    ring(p, top[::-1], "quay_concrete")
    hx0, hx1, hy0, hy1 = HATCH
    under = TOP - .72
    # What is left of the slab around the hatch, from below.
    for x0, x1, y0, y1 in ((WEST + .6, hx0, SOUTH + .6, NORTH - .6), (hx1, EAST - .6, SOUTH + .6, NORTH - .6), (hx0, hx1, SOUTH + .6, hy0), (hx0, hx1, hy1, NORTH - .6)):
        p.add([(x0, y0, under), (x1, y0, under), (x1, y1, under), (x0, y1, under)], [(3, 2, 1, 0)], "quay_concrete")
    deep = under - UNDER
    for k in range(9):
        x = -9.75 + k * 2.44 + 1.55
        p.box((x, 0, UNDER + deep / 2 + .02), (.34, NORTH - SOUTH - 1.1, deep), "quay_concrete", 1.12)
    for k in range(7):
        y = -6.6 + k * 2.2
        x0 = hx1 + .2 if hy0 - .3 < y < hy1 + .3 else WEST + .5
        p.box(((x0 + EAST - .5) / 2, y, UNDER + deep / 2 + .03), (EAST - .5 - x0, .3, deep), "quay_concrete", 1.0)
    # A frame of steel lines the hatch.
    for x in (hx0 + .05, hx1 - .05):
        p.box((x, (hy0 + hy1) / 2, (TOP + under) / 2), (.1, hy1 - hy0, TOP - under + .04), "quay_steel")
    for y in (hy0 + .05, hy1 - .05):
        p.box(((hx0 + hx1) / 2, y, (TOP + under) / 2), (hx1 - hx0, .1, TOP - under + .04), "quay_steel")
    # The open edge ends in a steel nosing, bright where feet leave it, over a rubber bumper for the ship's boat hooks.
    for x0, x1, y, s in ((-7.6, 7.8, SOUTH, -1),):
        p.box(((x0 + x1) / 2, y - s * .07, TOP - .035), (x1 - x0, .2, .09), "quay_bright")
        p.box(((x0 + x1) / 2, y + s * .02, TOP - .14), (x1 - x0, .05, .2), "quay_steel")
        for k in range(int((x1 - x0) / .8)):
            bolt(p, (x0 + .4 + k * .8, y + s * .045, TOP - .15), (0, s, 0), .024)
    for k in range(8):
        x = -6.9 + k * 2
        p.box((x, SOUTH - .12, TOP - .4), (.9, .2, .26), "quay_rubber")
        for d in SIDES:
            p.box((x + d * .5, SOUTH - .06, TOP - .4), (.08, .12, .32), "quay_steel")
    # The trolley that moves the tubs runs on two flat rails, let into the paving, from the landing to the back row.
    for x in (-4.35, -2.85):
        p.box((x, .2, TOP - .02), (.11, 15.4, .06), "quay_bright")
        for d in SIDES:
            p.box((x + d * .075, .2, TOP - .024), (.03, 15.4, .06), "quay_joint")
        for y in (-7.5, 7.9):
            p.box((x, y, TOP + .07), (.2, .16, .16), "quay_yellow")
    # Rings to tie the ship down to fold flat into round cups.
    for x in (.6, 4.8):
        for y in (-7.6, -4.4):
            disc(p, (x, y, TOP), (0, 0, 1), .19, "quay_joint", 16)
            hoop = [(x + .12 * cos(k * tau / 16), y + .12 * sin(k * tau / 16), TOP + .014) for k in range(17)]
            p.tube(hoop, .017, "quay_bright", 6, caps=False)
            p.box((x, y + .12, TOP + .012), (.09, .06, .03), "quay_steel")
    # Hairline cracks run out from the hatch, the joints and the rings, where the slab is pulled. Some were filled, and one corner has broken out and been patched.
    rng = Random(31)
    for x, y, way, long, filled in ((hx1, hy0, -.5, 3.1, False), (hx1, hy1, .7, 2.6, True), (.6, -4.4, .9, 2.3, False), (4.8, -7.6, 2.4, 2.7, True), (-1.4, 5.6, -1.1, 2.9, False), (8.2, 1.2, 2.7, 2.4, False), (1.8, 2.2, -2.2, 1.9, False), (5, -1.2, .4, 2.2, True), (-6.6, -4.8, 1.2, 1.7, False)):
        spots, turn = [(x, y)], way
        while long > 0:
            step = rng.uniform(.07, .2)
            turn += (way - turn) * .5 + rng.uniform(-.7, .7)
            x, y, long = x + step * cos(turn), y + step * sin(turn), long - step
            spots.append((x, y))
        wide = [(.017 if filled else .006) * rng.uniform(.5, 1.2) * (1 - k / len(spots)) + .0015 for k in range(len(spots))]
        rim = [(a - w * sin(way) * side, b + w * cos(way) * side, TOP + .0065) for side in (-1, 1) for (a, b), w in zip(spots, wide)]
        n = len(spots)
        p.add(rim, [(k, k + 1, n + k + 1, n + k) for k in range(n - 1)], "quay_recast" if filled else "quay_joint")
    for x, y, r in ((-1.4, 2.2, .3), (5, -4.6, .2), (8.2, 4.6, .26), (1.8, -1.2, .17)):
        p.add([(x + r * rng.uniform(.6, 1.1) * cos(k * tau / 11), y + r * rng.uniform(.6, 1.1) * sin(k * tau / 11), TOP + .006) for k in range(11)], [tuple(range(11))], "quay_recast")
    # Kerbs under the railing keep soil and tools from going over.
    for a, b in (((WEST + .2, SOUTH + .2), (WEST + .2, NORTH - .2)), ((EAST - .2, SOUTH + .2), (EAST - .2, NORTH - .2)), ((WEST + .2, SOUTH + .2), (-7.6, SOUTH + .2)), ((7.8, SOUTH + .2), (EAST - .2, SOUTH + .2)), ((WEST + .2, NORTH - .2), (EAST - .2, NORTH - .2))):
        n = max(1, round(hypot(b[0] - a[0], b[1] - a[1]) / 2.4))
        for k in range(n):
            c, d = [tuple(a[i] + (b[i] - a[i]) * t for i in (0, 1)) for t in (k / n, (k + 1) / n)]
            size = (abs(d[0] - c[0]) - .012 if a[1] == b[1] else .3, abs(d[1] - c[1]) - .012 if a[0] == b[0] else .3, .12)
            p.box(((c[0] + d[0]) / 2, (c[1] + d[1]) / 2, TOP + .055), size, "quay_concrete", .96 if min(size[:2]) > .25 else 1)
    # Scuppers let the rain out over a spout of copper.
    for x, y, s, across in ((-10.6, SOUTH, -1, True), (11.5, SOUTH, -1, True), (-8, NORTH, 1, True), (9, NORTH, 1, True), (EAST, -3.5, 1, False), (EAST, 6, 1, False), (WEST, -6, -1, False), (WEST, 6, -1, False)):
        a, b = ((x, y - s * .1, TOP - .32), (x, y + s * .3, TOP - .38)) if across else ((x - s * .1, y, TOP - .32), (x + s * .3, y, TOP - .38))
        p.tube([a, b], .06, "brass", 10, caps=False)
    return p.build()


# The flights as in graft-quay.ts: 8 long ones to the fork, then 5 short ones between the branches.
LOW, HIGH = 8, 5
LEVELS = [-24 + 40 * i / LOW for i in range(LOW + 1)] + [FORK + 24 * (i + 1) / HIGH for i in range(HIGH)]
LANDING, WIDE = 1.6, 1.4


def turns(i):
    return (-4.8, 4.8) if i < LOW else (-3.6, 3.8)


def lanes(i):
    return (-6.3, -7.8) if i < LOW else (-9, -10.5)


def railing(p, a, b, mat="quay_steel", posts=True):
    """Posts with a hand rail and a knee rail, from a to b along their feet."""
    a, b = Vector(a), Vector(b)
    n = max(1, round((b - a).length / 1.5))
    for h, r in ((1.08, .026), (.56, .017)):
        p.tube([a + Vector((0, 0, h)), b + Vector((0, 0, h))], r, "quay_bright" if h > 1 else mat, 8)
    for k in range(n + 1) if posts else ():
        at = a.lerp(b, k / n)
        p.tube([at - Vector((0, 0, .1)), at + Vector((0, 0, 1.08))], .021, mat, 6, caps=False)


def channel(p, a, b, side, deep=.24, mat="quay_steel"):
    """A stringer with its flanges turned to `side`."""
    a, b = Vector(a), Vector(b)
    up = Vector((0, 0, deep / 2))
    out = Vector((side * .07, 0, 0))
    for lift in (up, -up):
        verts = [a + lift, b + lift, b + lift + out, a + lift + out]
        verts += [v - lift.normalized() * .014 for v in verts]
        p.add(verts, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mat)
        p.add(verts, [(3, 2, 1, 0), (4, 5, 6, 7), (1, 5, 4, 0), (2, 6, 5, 1), (3, 7, 6, 2), (0, 4, 7, 3)], mat)
    web = [a + up, b + up, b - up, a - up]
    p.add(web, [(0, 1, 2, 3)], mat)
    p.add(web, [(3, 2, 1, 0)], mat)


def lamp(p, x, y, z, way):
    """A small shaded lamp on an arm. graft-quay.ts lights the same spots."""
    p.tube([(x, y, z), (x + way * .3, y, z + .12), (x + way * .45, y, z + .04)], .016, "steel", 6)
    p.tube([(x + way * .45, y, z + .07), (x + way * .45, y, z - .05)], [.035, .13], "quay_enamel", 12)
    p.blob((x + way * .45, y, z - .06), (.05, .05, .05), "lamp", rings=5, sides=8)
    p.emit((x + way * .45, y, z - .3), 4.2, 2)


def stair():
    """Steel flights of open treads. Below the fork they stand on columns tied to the trunk, and above it they hang from the deck."""
    p = Part("graft_quay_stair")
    for i in range(LOW + HIGH):
        low, high = LEVELS[i], LEVELS[i + 1]
        a, b = turns(i) if i % 2 == 0 else turns(i)[::-1]
        x = lanes(i)[i % 2]
        for s in SIDES:
            channel(p, (x + s * .69, a, low - .1), (x + s * .69, b, high - .1), -s)
            railing(p, (x + s * .72, a, low), (x + s * .72, b, high))
        steps = round((high - low) / .2)
        for k in range(steps):
            t = (k + .5) / steps
            y, z = a + (b - a) * t, low + (high - low) * (k + 1) / steps
            way = 1 if b > a else -1
            p.box((x, y, z - .03), (1.34, .29, .03), "grating")
            p.box((x, y - way * .15, z - .035), (1.34, .025, .055), "quay_bright")
        if i + 1 == LOW + HIGH:
            continue
        s = 1 if b > a else -1
        end = b + s * LANDING
        inner, outer = lanes(i)[0] + WIDE / 2, lanes(i + 1)[1] - WIDE / 2
        mid, wide = (inner + outer) / 2, inner - outer
        p.box((mid, (b + end) / 2, high - .03), (wide - .14, LANDING, .045), "grating")
        for y in (b + s * .04, end - s * .04):
            p.box((mid, y, high - .12), (wide, .08, .2), "quay_steel")
        for x in (inner - .04, mid, outer + .04):
            p.box((x, (b + end) / 2, high - .12), (.07, LANDING, .18), "quay_steel")
        for y0, y1, x0, x1 in ((end, end, inner, outer), (b, end, inner, inner), (b, end, outer, outer)):
            railing(p, (x0, y0, high), (x1, y1, high))
        p.box((mid, end, high + .06), (wide, .02, .12), "quay_steel")
        if i % 2:
            lamp(p, inner - .02, end - s * .12, high + 2.25, -1)
            p.tube([(inner, end - s * .12, high), (inner, end - s * .12, high + 2.25)], .024, "quay_steel", 8)
        if i < LOW:
            # A tie on a bolted plate holds every landing to the corner of the trunk.
            p.beam((-5.62, b + s * .1, high - .12), (-5.2, s * 4.02, high - .12), .1, "quay_steel")
            p.box((-5.52, s * 3.7, high - .12), (.05, .5, .42), "quay_steel")
            p.beam((-5.56, s * 3.75, high - .12), (-5.62, b + s * .1, high - .12), .09, "quay_steel")
            # Below it a knee runs down to a second plate and carries the weight into the concrete.
            p.beam((-7.8, s * 4.5, high - .2), (-5.52, s * 3.7, high - 1.9), .11, "quay_steel")
            p.beam((-7.8, s * 4.5, high - .2), (-7.8, b + s * .1, high - .2), .11, "quay_steel")
            p.box((-5.52, s * 3.7, high - 1.9), (.05, .5, .5), "quay_steel")
            for dy in (-.17, .17):
                for dz in (-.13, .13):
                    bolt(p, (-5.545, s * 3.7 + dy, high - .12 + dz), (-1, 0, 0), .022)
    foot, head = STREET + .16, FORK
    for s in SIDES:
        for x in (-5.62, -8.48):
            p.box((x, s * 6.36, (foot + head) / 2), (.22, .22, head - foot), "quay_steel")
            p.box((x, s * 6.36, foot + .02), (.4, .4, .05), "quay_steel")
            for dx in SIDES:
                for dy in SIDES:
                    bolt(p, (x + dx * .14, s * 6.36 + dy * .14, foot + .04), (0, 0, 1), .024)
        # Rods between the columns keep them from swaying.
        for k in range(LOW):
            if (k % 2 == 0) == (s > 0) or k == 0:
                continue
            z = LEVELS[k]
            p.tube([(-5.62, s * 6.42, z), (-8.48, s * 6.42, z + 4.6)], .028, "quay_steel", 5)
            p.tube([(-8.48, s * 6.42, z), (-5.62, s * 6.42, z + 4.6)], .028, "quay_steel", 5)
        for x in (-8.28, -11.22):
            y = -5.18 if s < 0 else 5.38
            low = FORK if s < 0 else LEVELS[LOW + 1]
            p.box((x, y, (low + UNDER) / 2), (.16, .16, UNDER - low), "quay_steel")
            p.box((x, y, UNDER - .03), (.5, .5, .06), "quay_steel")
    # Every landing up here is also braced against the nearest branch.
    for i in range(LOW + 1, LOW + HIGH):
        z = LEVELS[i] - .12
        x, y, wide, deep = branch(z)
        s = -1 if i % 2 == 0 else 1
        face, edge = -(x + wide / 2) + .1, -5.18 if s < 0 else 5.38
        if face < -8.3:
            continue
        for a, drop in ((edge, 0), (edge, 1.5)):
            p.beam((-8.28, a, z), (face, s * y, z - drop), .12, "quay_steel")
        p.box((face - .1, s * y, z - .75), (.05, .5, 2.1), "quay_steel")
    # The gangway to the first short flight, and the gallery in between the western branches.
    p.box((-9, -4.2, FORK - .03), (WIDE, 1.2, .045), "grating")
    p.box((-6.3, -1.5, FORK - .03), (1.6, 6.6, .045), "grating")
    for x in (-9.7, -8.3):
        railing(p, (x, -4.8, FORK), (x, -3.6, FORK))
        p.box((x, -4.2, FORK - .12), (.06, 1.2, .18), "quay_steel")
    railing(p, (-7, -4.8, FORK), (-7, 1.8, FORK))
    railing(p, (-7, 1.8, FORK), (-5.55, 1.8, FORK))
    p.box((-7, -1.5, FORK - .12), (.07, 6.6, .18), "quay_steel")
    for y in (-3.6, -1.2, 1.6):
        p.beam((-5.5, y, FORK - .12), (-7, y, FORK - .12), .1, "quay_steel")
        p.beam((-5.5, y, FORK - 1.2), (-6.9, y, FORK - .15), .08, "quay_steel")
        p.box((-5.52, y, FORK - .65), (.05, .24, 1.5), "quay_steel")
    return p.build()


def beam():
    """The service beam: a yellow lattice girder with a hoist parked at one end, and under it the bar that hooks ride along."""
    p = Part("graft_quay_beam")
    half, z0, z1, d = 4.86, 34.12, 34.92, .26
    for z in (z0, z1):
        for y in (-d, d):
            p.box((0, y, z), (half * 2, .11, .11), "quay_yellow")
    n = 14
    for k in range(n):
        a, b = -half + half * 2 * k / n, -half + half * 2 * (k + 1) / n
        for y in (-d, d):
            p.beam((a, y, z0 if k % 2 else z1), (b, y, z1 if k % 2 else z0), .06, "quay_yellow")
        for z in (z0, z1):
            p.beam((a, -d if k % 2 else d, z), (b, d if k % 2 else -d, z), .035, "quay_yellow")
        for y in (-d, d):
            p.box((b, y * 1.18, z0 + .02), (.2, .012, .15), "quay_yellow")
            for dx in (-.05, .05):
                bolt(p, (b + dx, y * 1.2, z0 + .03), (0, 1 if y > 0 else -1, 0), .015, "quay_yellow")
    for s in SIDES:
        # Shoes with anchor bolts carry the ends on the branches.
        p.box((s * (half - .1), 0, (z0 + z1) / 2), (.07, .9, 1.1), "quay_steel")
        for y in (-.36, .36):
            for z in (-.4, 0, .4):
                bolt(p, (s * (half - .135), y, (z0 + z1) / 2 + z), (-s, 0, 0), .03)
        p.box((s * (half - .3), 0, z0 - .12), (.4, .5, .08), "quay_steel")
    p.tube([(-half + .15, 0, 34), (half - .15, 0, 34)], .06, "quay_bright", 14)
    for k in range(5):
        x = -4.2 + k * 2.1
        p.box((x, 0, 34.08), (.06, .36, .05), "quay_yellow")
        p.box((x, 0, 34.05), (.05, .07, .09), "quay_yellow")
    # The hoist lifts pipes and tools from the gallery. Its chain is tied up, out of the way.
    p.at(3.6, 0, 35.1)
    p.box((0, 0, 0), (.6, .34, .26), "quay_enamel")
    p.tube([(-.42, 0, .02), (.42, 0, .02)], .1, "quay_steel", 14)
    for dx in (-.24, .24):
        for y in (-d, d):
            p.tube([(dx, y - .03, -.1), (dx, y + .03, -.1)], .07, "quay_bright", 12)
    p.at()
    p.tube([(3.6, -.36, 35.05), (3.6, -.36, 34.5), (3.75, -.36, 34.35), (3.95, -.36, 34.5), (4.0, -.3, 34.75)], .016, "steel", 6)
    return p.build()


def nut(p, at, way, r=.03):
    """A nut on its washer, large enough to see from standing height."""
    way = Vector(way)
    p.tube([Vector(at), Vector(at) + way * .008], r * 1.7, "quay_steel", 10)
    p.tube([Vector(at) + way * .008, Vector(at) + way * .034], r, "quay_bright", 6, smooth=False)


def tub(seed):
    """A square tub that the ship can lift: staves in a steel frame, with trunnions and feet for the trolley. Some staves have been replaced."""
    p = Part("graft_quay_tub")
    rng = Random(seed + 20)
    w, h = .92, 1.12
    for s in SIDES:
        for side in range(2):
            for k in range(7):
                x = -w + .13 + k * (2 * w - .26) / 6
                out, short = rng.uniform(-.012, .012), rng.uniform(0, .035)
                mat = rng.choices(("quay_tub", "quay_tub_old", "quay_tub_new"), (6, 3, 1.4))[0]
                at, size = (x, s * (w + out), .2 + (h - short) / 2), (.25 - rng.uniform(0, .012), .07, h - short)
                p.box(at if side else (at[1], at[0], at[2]), size if side else (size[1], size[0], size[2]), mat)
        for z in (.36, 1.14):
            p.box((0, s * (w + .055), z), (2 * w + .12, .025, .1), "quay_steel")
            p.box((s * (w + .055), 0, z), (.025, 2 * w + .12, .1), "quay_steel")
            for u in (-.7, -.24, .24, .7):
                nut(p, (u, s * (w + .067), z), (0, s, 0), .019)
                nut(p, (s * (w + .067), u, z), (s, 0, 0), .019)
        for d in SIDES:
            p.box((s * w, d * w, .72), (.16, .16, 1.24), "quay_steel")
            p.box((s * w, d * w, .05), (.25, .25, .1), "quay_steel")
            # A gusset stiffens the corner over the foot.
            for flat in range(2):
                q = [(0, .1), (.34, .1), (0, .5)]
                pts = [(s * (w - .06 - u), d * (w + .084), v) if flat else (s * (w + .084), d * (w - .06 - u), v) for u, v in q]
                p.add(pts, [(0, 1, 2), (2, 1, 0)], "quay_steel")
        p.box((s * (w + .075), 0, 1.0), (.03, .34, .34), "quay_steel")
        for y in SIDES:
            for z in (.88, 1.12):
                nut(p, (s * (w + .09), y * .12, z), (s, 0, 0), .02)
        p.tube([(s * (w + .06), 0, 1.0), (s * (w + .22), 0, 1.0)], .06, "quay_bright", 12)
        p.tube([(s * (w + .22), 0, 1.0), (s * (w + .25), 0, 1.0)], .1, "quay_steel", 12)
        p.box((s * w, 0, 1.345), (.14, 2 * w + .16, .05), "quay_tub_new" if s > 0 else "quay_tub")
        p.box((0, s * w, 1.35), (2 * w - .1, .14, .05), "quay_tub")
    p.box((0, 0, .18), (2 * w - .1, 2 * w - .1, .08), "quay_tub_old")
    # A zinc tag tells the graft and the year.
    for s in SIDES:
        p.box((.42, s * (w + .072), .78), (.24, .008, .15), "zinc")
        for x in (.32, .52):
            bolt(p, (x, s * (w + .076), .78), (0, s, 0), .01, "brass")
    rows, verts = 9, []
    for i in range(rows + 1):
        for k in range(rows + 1):
            x, y = (i / rows * 2 - 1) * .88, (k / rows * 2 - 1) * .88
            verts.append((x, y, 1.2 + .1 * max(0, 1 - hypot(x, y) * 1.3) + rng.uniform(-.022, .022)))
    p.add(verts, [(i * (rows + 1) + k, (i + 1) * (rows + 1) + k, (i + 1) * (rows + 1) + k + 1, i * (rows + 1) + k + 1) for i in range(rows) for k in range(rows)], "quay_soil", True)
    clods(p, rng, 34, (-.84, .84), (-.84, .84), 1.215)
    return p.build()


def clods(p, rng, n, xs, ys, z):
    """Lumps of soil that lie loose on a bed."""
    for k in range(n):
        r = rng.uniform(.012, .04)
        p.blob((rng.uniform(*xs), rng.uniform(*ys), z), (r, r * rng.uniform(.7, 1.1), r * .7), "quay_soil", rings=4, sides=6)


def trolley():
    """A flat trolley under a tub. Its bed stands clear over four flanged wheels in sprung brackets, with a bar to push, a brake and a chock."""
    p = Part("graft_quay_trolley")
    bed = .62
    for s in SIDES:
        x = s * .75
        # The sills lie inside the wheels, so that the wheels are seen from the side.
        p.box((s * .5, 0, bed - .1), (.1, 2.5, .15), "quay_yellow")
        for y in (-.78, .78):
            p.tube([(x - .05, y, .22), (x + .05, y, .22)], .22, "quay_bright", 28)
            p.tube([(x - s * .085, y, .22), (x - s * .05, y, .22)], .26, "quay_steel", 28)
            p.tube([(x + s * .05, y, .22), (x + s * .056, y, .22)], .16, "quay_yellow", 24)
            for k in range(5):
                a = k * tau / 5
                p.tube([(x + s * .056, y + .11 * cos(a), .22 + .11 * sin(a)), (x + s * .062, y + .11 * cos(a), .22 + .11 * sin(a))], .026, "quay_joint", 10)
            p.tube([(s * .4, y, .22), (s * .86, y, .22)], .035, "quay_steel", 10)
            p.tube([(s * .82, y, .22), (s * .87, y, .22)], .062, "brass", 12)
            # A fork comes down from the bed and holds the axle on the outside.
            for d in SIDES:
                p.beam((s * .85, y + d * .2, bed - .06), (s * .85, y, .22), .045, "quay_yellow")
            for k in range(3):
                p.box((s * .62, y, bed - .19 - k * .02), (.07, .6 - k * .16, .016), "quay_steel")
        for y in (-1.27, 1.27):
            p.tube([(s * .5, y, bed - .1), (s * .5, y + (.08 if y > 0 else -.08), bed - .1)], [.05, .08], "quay_rubber", 12)
    for y in (-1.2, -.78, 0, .78, 1.2):
        p.box((0, y, bed - .08), (1.8, .1, .1), "quay_yellow")
    for k in range(8):
        x = -.875 + k * .25
        p.box((x, 0, bed - .02), (.238, 2.5 - (k % 3) * .02, .04), ("quay_tub", "quay_tub_old", "quay_tub")[k % 3])
        for y in (-1.2, 1.2):
            bolt(p, (x, y, bed), (0, 0, 1), .014)
    for x in (-.5, .5):
        p.tube([(x, 1.2, bed - .05), (x, 1.45, 1.12)], .024, "quay_steel", 8)
    p.tube([(-.62, 1.45, 1.12), (.62, 1.45, 1.12)], .026, "quay_bright", 10)
    p.tube([(-.93, .25, bed - .1), (-1.0, .42, 1.0)], .016, "quay_steel", 8)
    p.blob((-1.0, .42, 1.02), (.035, .035, .035), "quay_yellow", rings=6, sides=8)
    p.at(.75, -1.08, .0)
    p.add([(-.07, -.16, .012), (.07, -.16, .012), (.07, .12, .012), (-.07, .12, .012), (-.07, .12, .14), (.07, .12, .14)], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (0, 4, 3)], "quay_tub_old")
    p.at()
    return p.build()


def litter(seed):
    """What a tree drops around its tub: leaves, a little soil and an orange or two."""
    p = Part("graft_quay_litter")
    rng = Random(seed)
    for k in range(46):
        a, r = rng.uniform(0, tau), 1.15 + abs(rng.gauss(0, .55))
        x, y, turn, long = r * cos(a), r * sin(a), rng.uniform(0, tau), rng.uniform(.06, .1)
        way, side = Vector((cos(turn), sin(turn), 0)) * long, Vector((-sin(turn), cos(turn), 0)) * long * .28
        at = Vector((x, y, .008))
        lift = Vector((0, 0, rng.uniform(.005, .02)))
        p.add([at - way, at + side + lift, at + way + lift, at - side + lift, at], [(0, 4, 1), (1, 4, 2), (2, 4, 3), (3, 4, 0)][::1], ("orchards_shoot", "orchards_citrus", "quay_leaf")[k % 3], True, [(0, .5), (.5, .9), (1, .5), (.5, .1), (.5, .5)])
    for k in range(2):
        a = rng.uniform(0, tau)
        p.blob((1.25 * cos(a), 1.25 * sin(a), .056), (.06, .06, .057), "orchards_fruit", rings=8, sides=12)
    for k in range(26):
        a, r = rng.gauss(1.2, .35), 1.05 + abs(rng.gauss(0, .2))
        p.blob((r * cos(a), r * sin(a), .006), (rng.uniform(.012, .035), rng.uniform(.012, .03), .012), "quay_soil", rings=4, sides=6)
    return p.build()


def sapling(p, x, y, z, rng, grafted=True):
    """A young tree of one winter: rootstock, a waxed graft tied with tape, and a few leaves on a cane."""
    lean = rng.uniform(-.04, .04)
    vigor = rng.random()
    high = .45 + .85 * vigor
    p.tube([(x, y, z), (x + lean * .3, y, z + .22), (x + .015 + lean, y + lean, z + high)], [.015, .013, .006], "orchards_bark", 6)
    p.tube([(x + .045, y, z - .05), (x + .045, y, z + high + .1)], .008, "quay_wax", 5)
    if grafted:
        p.tube([(x + lean * .3, y, z + .19), (x + lean * .3, y, z + .27)], [.021, .019], "quay_wax", 8)
    for h in (.45, .72):
        p.tube([(x + .02, y, z + high * h), (x + .02, y, z + high * h + .02)], .034, "rope", 6)
    # The strong ones have branched, and their leaves sit out on the twigs.
    twigs = [(0, 0, 1)]
    for k in range(round(vigor * 4)):
        a, h = k * 2.3 + rng.uniform(0, 1), rng.uniform(.5, .85)
        reach = rng.uniform(.1, .22)
        twigs.append((reach * cos(a), reach * sin(a), h + .12))
        p.tube([(x + lean * h, y, z + high * h), (x + lean + reach * cos(a), y + reach * sin(a), z + high * (h + .12))], [.007, .004], "orchards_bark", 5)
    for k in range(5 + round(vigor * 17)):
        dx, dy, h = twigs[k % len(twigs)]
        a, h = k * 2.4 + rng.uniform(-.3, .3), z + high * h * rng.uniform(.55 if h == 1 else .92, 1.02)
        way = Vector((cos(a), sin(a), rng.uniform(-.25, .8)))
        leaf(p, Vector((x + lean + dx, y + dy, h)), way, rng, rng.uniform(.08, .19), "orchards_shoot" if k % 3 == 0 else "orchards_citrus", True)
    return p


def trough(seed):
    """Grafts of this winter in a raised bed of planks, each tied to its cane and labelled with a zinc tag. No two have grown alike, and a few did not take."""
    p = Part("graft_quay_trough")
    long, wide, high = 3, 1.3, .62
    rng = Random(12 + seed * 7)
    for s in SIDES:
        for k in range(3):
            joint = rng.uniform(-.9, .9)
            for x0, x1 in ((-long / 2, joint), (joint, long / 2)):
                p.box(((x0 + x1) / 2, s * (wide / 2 + rng.uniform(-.006, .006)), .12 + k * .2), (x1 - x0 - .008, .05, .192), rng.choice(("quay_tub", "quay_tub", "quay_tub_old", "quay_tub_new")))
            p.box((s * long / 2, 0, .12 + k * .2), (.05, wide - .05, .192), rng.choice(("quay_tub", "quay_tub_old")))
        for x in (-long / 2, -.5, .5, long / 2):
            p.box((x, s * (wide / 2 + .03), .34), (.08, .05, .68), "quay_steel")
            for z in (.12, .32, .52):
                nut(p, (x, s * (wide / 2 + .055), z), (0, s, 0), .014)
    p.box((0, 0, high - .06), (long - .06, wide - .06, .05), "quay_soil")
    clods(p, rng, 120, (-1.44, 1.44), (-.6, .6), high - .035)
    for i in range(9):
        for k in range(3):
            x, y = -1.3 + i * .325 + rng.uniform(-.04, .04), -.4 + k * .4 + rng.uniform(-.03, .03)
            if rng.random() < .16:
                # It did not take: only the stump and its cane are left.
                p.tube([(x, y, high - .05), (x + .01, y, high + .14)], .014, "orchards_bark", 6)
                p.tube([(x + .045, y, high - .05), (x + .06, y, high + .8)], .008, "quay_wax", 5)
                continue
            sapling(p, x, y, high - .04, rng)
            if i % 3 == 0:
                p.box((x - .07, y - .1, high + .05), (.05, .004, .09), "zinc")
    # A thin pipe drips along every row.
    for y in (-.33, .07, .47):
        p.tube([(-long / 2 - .08, y, high + .01), (long / 2 - .1, y, high + .01)], .009, "quay_rubber", 5)
    p.tube([(-long / 2 - .08, -.33, high + .01), (-long / 2 - .08, .47, high + .01)], .014, "brass", 6)
    p.tube([(-long / 2 - .08, 0, high + .01), (-long / 2 - .08, 0, .03), (-long / 2 - .5, 0, .03)], .012, "quay_rubber", 6)
    return p.build()


def plate(p, points, y, thick, mat, bevel=0, edge=None):
    """A flat piece that faces -Y, cut along `points` in x and z, counterclockwise as seen from the front. Its rim slopes back by `bevel`."""
    n, inner = len(points), []
    for i, q in enumerate(points):
        a, b = Vector(points[i - 1]), Vector(points[(i + 1) % n])
        q = Vector(q)
        ins = [Vector((-w.y, w.x)) for w in ((q - a).normalized(), (b - q).normalized())]
        way = (ins[0] + ins[1]).normalized()
        inner.append(q + way * bevel / max(.5, way.dot(ins[0])))
    verts = [(x, y, z) for x, z in points] + [(x, y - thick, z) for x, z in inner]
    p.add(verts, [tuple(range(n, 2 * n))], mat)
    p.add(verts, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], edge or mat)


def along(path, wide):
    """The outline around a bent line in x and z. `wide` is half its width at every point."""
    sides = ([], [])
    for i, (x, z) in enumerate(path):
        a, b = path[max(0, i - 1)], path[min(i + 1, len(path) - 1)]
        long = hypot(b[0] - a[0], b[1] - a[1])
        nx, nz = -(b[1] - a[1]) / long * wide[i], (b[0] - a[0]) / long * wide[i]
        sides[0].append((x - nx, z - nz))
        sides[1].append((x + nx, z + nz))
    return sides[0] + sides[1][::-1]


def tool_board(p):
    """A limewashed board with a painted shape for every tool, so that anyone can see what is missing."""
    face = .352
    for k in range(6):
        p.box((0, .38, 1.0 + k * .142), (2.3, .024, .137), "quay_lime")
    for x in (-1.1, 0, 1.1):
        p.box((x, .415, 1.2), (.07, .04, 1.2), "quay_tub")
    p.box((0, .37, 1.795), (2.36, .1, .03), "quay_tub")

    def shadow(points, grow=.013):
        plate(p, points, face, .0015, "quay_shadow", -grow)

    def peg(x, z):
        p.tube([(x, face + .01, z), (x, face - .055, z), (x, face - .065, z + .018)], .0055, "quay_steel", 6)

    def handle(path, wide, mat, y=face - .008, thick=.026):
        plate(p, along(path, wide), y, thick, mat, .007)

    def rivets(path):
        for x, z in path:
            p.tube([(x, face - .03, z), (x, face - .038, z)], .0055, "brass", 8, smooth=False)

    # Three grafting knives, the longest ground thin by years on the stone. The fourth lies on the bench.
    for i, (x, long, wide) in enumerate(((-1.02, .2, .021), (-.9, .17, .025), (-.79, .21, .014), (-.68, .18, .021))):
        top = 1.66
        grip = [(x, top - .15), (x + .003, top - .1), (x, top - .05), (x, top)]
        blade = [(x - wide, top - .15), (x - wide * .8, top - .15 - long * .7), (x + wide * .75, top - .15 - long), (x + wide, top - .15 - long * .8), (x + wide * .9, top - .15)]
        shadow(blade)
        shadow(along(grip, [.015, .019, .016, .02]))
        peg(x, top - .012)
        if i == 3:
            continue
        plate(p, blade, face - .014, .005, "quay_blade", .008, "quay_bright")
        handle(grip, [.015, .019, .016, .02], ("quay_tub", "quay_tub_old", "quay_tub_new")[i])
        rivets([(x, top - .125), (x, top - .075)])
        p.box((x, face - .021, top - .153), (.03, .026, .014), "brass")
    # A pruning saw with a bent back. The teeth are filed bright.
    back = [(-.5 + .05 * sin(t * 1.5), 1.52 - .36 * t) for t in (k / 26 for k in range(27))]
    saw = along(back, [.034 - .016 * k / 26 for k in range(27)])
    shadow(saw)
    plate(p, saw, face - .014, .004, "quay_blade", .003, "quay_bright")
    for k in range(26):
        (x0, z0), (x1, z1) = saw[k], saw[k + 1]
        out = -.011 if saw[0][0] < back[0][0] else .011
        q = [(x0, face - .017, z0), (x1, face - .017, z1), (x1 + out, face - .017, z1 + .002)]
        p.add(q, [(0, 1, 2), (2, 1, 0)], "quay_bright")
    grip = [(-.5, 1.5), (-.507, 1.56), (-.495, 1.62), (-.462, 1.68)]
    shadow(along(grip, [.026, .021, .022, .028]))
    handle(grip, [.026, .021, .022, .028], "quay_tub_new")
    rivets([(-.502, 1.53), (-.503, 1.59)])
    peg(-.47, 1.665)
    # Raffia, waxed tape and rubber, each wound into a coil of its own size with its end hanging out.
    for i, (x, r, wound, mat) in enumerate(((-.27, .085, 9, "rope"), (-.06, .06, 6, "quay_wax"), (.11, .072, 5, "quay_rubber"))):
        z, rng = 1.6 - r, Random(i)
        peg(x, z + r - .008)
        for k in range(wound):
            a, d = k * 2.4, .013 * sqrt(k / wound)
            wide = r + d * cos(a) + rng.uniform(-.004, .004)
            p.tube([(x + wide * cos(t * tau / 22) * .93, face - .024 + d * sin(a) * .9, z + wide * sin(t * tau / 22) - .006 * cos(t * tau / 11)) for t in range(23)], .0052, mat, 5, caps=False)
        p.tube([(x + r * .7, face - .03, z - r * .7), (x + r * .95, face - .026, z - r - .05), (x + r * .8, face - .018, z - r - .13)], .0048, mat, 5)
        # A turn around the whole coil keeps it together.
        for s in (.0, .008):
            p.tube([(x + s + .016 * cos(t * tau / 8), face - .024 + .022 * sin(t * tau / 8), z - r) for t in range(9)], .004, mat, 4, caps=False)
    # Secateurs: two bent handles that cross in a bolt, a hooked jaw and a blade, held open by a spring.
    def secateurs(x, z, k, mat):
        one = [(x + dx * k, z + dz * k) for dx, dz in ((.012, .02), (-.02, -.03), (-.05, -.1), (-.056, -.18), (-.045, -.245))]
        two = [(2 * x - a, b) for a, b in one]
        wide = [.012 * k, .015 * k, .013 * k, .013 * k, .011 * k]
        jaw = [(x + dx * k, z + dz * k) for dx, dz in ((-.022, 0), (.012, -.004), (.02, .05), (.002, .105), (-.02, .085), (-.004, .045))]
        cut = [(x + dx * k, z + dz * k) for dx, dz in ((-.012, -.006), (.026, 0), (.04, .055), (.018, .11), (-.002, .04))]
        for line in (one, two):
            shadow(along(line, wide), .01)
        shadow(cut)
        shadow(jaw)
        handle(two, wide, mat, face - .006, .015)
        handle(one, wide, mat, face - .02, .015)
        plate(p, jaw, face - .012, .008, "quay_steel", .003, "quay_bright")
        plate(p, cut, face - .021, .005, "quay_blade", .007 * k, "quay_bright")
        p.tube([(x, face - .02, z), (x, face - .034, z), (x, face - .038, z)], [.013, .013, .009], "brass", 6, smooth=False)
        p.tube([(x + (t / 40 - .5) * .062 * k, face - .02 + .007 * cos(t * 1.1), z - .075 * k + .007 * sin(t * 1.1)) for t in range(41)], .0018, "quay_bright", 4)
        peg(x + .022 * k, z - .028 * k)
    secateurs(.33, 1.62, 1, "quay_enamel")
    secateurs(.5, 1.6, .8, "quay_red")
    # Loppers for branches as thick as a thumb, with grips of rubber.
    x, z = .72, 1.58
    for s in SIDES:
        line = [(x + s * .008, z), (x + s * .035, z - .1), (x + s * .062, z - .3), (x + s * .055, z - .46)]
        shadow(along(line, [.013, .011, .011, .015]))
        handle(line, [.013, .011, .011, .013], "quay_tub", face - .01, .02)
        p.tube([(q[0], face - .021, q[1]) for q in ((x + s * .0605, z - .35), (x + s * .055, z - .47))], [.017, .019], "quay_rubber", 10)
    hook = [(x - .02, z - .02), (x + .022, z - .02), (x + .04, z + .06), (x + .01, z + .13), (x - .03, z + .12), (x + .004, z + .06)]
    shadow(hook)
    plate(p, hook, face - .02, .008, "quay_blade", .009, "quay_bright")
    p.tube([(x, face - .02, z - .01), (x, face - .036, z - .01)], .013, "brass", 6, smooth=False)
    peg(x, z - .035)
    # A mallet for splitting stocks. Its faces are bruised pale.
    x, z = .94, 1.55
    shaft_ = [(x, z), (x + .004, z - .14), (x, z - .3)]
    head = [(x - .068, z - .035), (x + .068, z - .035), (x + .06, z + .055), (x - .06, z + .055)]
    shadow(head)
    shadow(along(shaft_, [.015, .015, .02]))
    handle(shaft_, [.012, .014, .018], "quay_tub_old", face - .024, .024)
    plate(p, head, face - .004, .07, "quay_tub_old", .012, "quay_tub_new")
    for s in SIDES:
        peg(x + s * .03, z - .05)


def bench():
    """Where the grafting is done: a scarred bench with a vise, knives, tape, wax over a small burner, and bundles of scions in a bucket."""
    p = Part("graft_quay_bench")
    for k in range(5):
        p.box((0, -.32 + k * .16, .9), (2.4, .152, .06), "quay_tub")
    for x in (-1.08, 1.08):
        for y in (-.32, .32):
            p.box((x, y, .435), (.09, .09, .87), "quay_tub")
        p.box((x, 0, .2), (.06, .6, .08), "quay_tub")
        p.box((x, 0, .82), (.07, .7, .09), "quay_tub")
    for k in range(4):
        p.box((0, -.22 + k * .15, .25), (2.2, .135, .03), "quay_tub")
    tool_board(p)
    rng = Random(4)
    # Bundles of scions, cut ends in damp sacking.
    for x, y, turn in ((-.7, -.05, .2), (-.42, .1, -.1)):
        p.at(x, y, .97, rz=turn)
        for k in range(12):
            a = k * 2.4
            r = .012 * sqrt(k)
            p.tube([(-.24, r * cos(a), r * sin(a) + .02), (.26 + rng.uniform(-.03, .05), r * cos(a) * 1.3, r * sin(a) * 1.3 + .02)], .006, "orchards_bark", 5)
        p.tube([(-.25, 0, .02), (-.08, 0, .02)], .056, "burlap", 10)
        p.tube([(.08, 0, .02), (.1, 0, .02)], .054, "rope", 10)
    p.at(0, 0, .93)
    p.tube([(.28, .1, 0), (.28, .1, .05)], .07, "brass", 12)
    p.tube([(.28, .1, .07), (.28, .1, .16)], [.075, .085], "quay_enamel", 14)
    p.tube([(.28, .1, .15), (.28, .1, .152)], .076, "quay_wax", 14)
    p.tube([(.28, .1, .14), (.36, .02, .27)], .008, "wood", 5)
    p.tube([(0, -.15, .012), (.1, -.2, .012)], .012, "wood", 6)
    p.box((.17, -.235, .012), (.13, .02, .004), "quay_bright")
    p.tube([(.55, -.1, 0), (.55, -.1, .035)], .05, "quay_wax", 14)
    p.tube([(.68, -.18, 0), (.68, -.18, .03)], .045, "rope", 14)
    for k in range(9):
        p.box((-.15 + rng.uniform(-.2, .3), -.2 + rng.uniform(-.1, .15), .004), (.05, .008, .004), "quay_wax")
    p.box((1.0, -.2, .09), (.12, .22, .18), "quay_steel")
    p.box((1.0, -.36, .13), (.12, .06, .1), "quay_steel")
    p.tube([(1.0, -.5, .1), (1.0, -.3, .1)], .016, "quay_bright", 8)
    p.tube([(.9, -.5, .1), (1.1, -.5, .1)], .01, "quay_bright", 6)
    p.at()
    # Buckets underneath: one with cuttings in water, one empty and turned over.
    for x, up in ((-.75, True), (-.25, False), (.5, True)):
        radii = [.12, .155] if up else [.155, .12]
        p.tube([(x, 0, .27), (x, 0, .56)], radii, "zinc", 16)
        p.tube([(x, 0, .53 if up else .28), (x, 0, .55 if up else .3)], .162, "zinc", 16)
        if up:
            for k in range(10):
                a = k * 2.4
                p.tube([(x + .05 * cos(a), .05 * sin(a), .4), (x + .11 * cos(a), .11 * sin(a), .7 + rng.uniform(-.05, .05))], .006, "orchards_bark", 5)
    return p.build()


def tools():
    """A corner where work goes on: sacks of soil, one of them open, clay pots, a can, a spade and a broom."""
    p = Part("graft_quay_tools")
    rng = Random(9)
    for n, (x, y, z, turn) in enumerate(((0, 0, .105, .1), (.6, .06, .105, -.12), (.28, .02, .275, .06), (.05, .8, .105, 1.5))):
        # A filled sack: flat below, slack at the corners, with a stitched end and creases that run in from it.
        p.at(x, y, z, rz=turn)
        rows, sides = 14, 22
        outlines = []
        for i in range(rows + 1):
            v = i / rows * 2 - 1
            wide, thick = .27 * (1 - .22 * abs(v) ** 5), .115 * (1 - abs(v) ** 3.2) + .012
            line = []
            for k in range(sides):
                a = k / sides * tau
                cx, cz = (abs(cos(a)) ** .7) * (1 if cos(a) > 0 else -1), (abs(sin(a)) ** .85) * (1 if sin(a) > 0 else -1)
                crease = 1 + .1 * abs(v) ** 2 * sin(k * 2.9 + n) + .035 * sin(v * 9 + k * .8 + n * 2)
                line.append((cx * wide * (1 + .03 * sin(v * 7 + n)), v * .43, max(-.098, cz * thick * crease - (.02 * v * v))))
            outlines.append(line)
        ring(p, outlines, "burlap", True)
        for s in SIDES:
            p.tube([(-.2, s * .425, -.015), (0, s * .435, -.005), (.2, s * .425, -.015)], .009, "rope", 5)
        p.at()
    # The open one has been dragged a little, and has leaked.
    p.at(-.62, -.2, .0)
    p.tube([(0, 0, .01), (0, 0, .2), (.01, 0, .38), (.02, 0, .43)], [.2, .23, .19, .22], "burlap", 14)
    p.blob((.01, 0, .36), (.19, .19, .06), "quay_soil", rings=6, sides=12)
    p.at()
    clods(p, rng, 40, (-1.05, -.35), (-.75, -.3), .008)
    for x, y, n in ((1.25, .3, 5), (1.52, .12, 3), (1.3, -.14, 1)):
        for k in range(n):
            z = k * .075
            p.tube([(x, y, z + .005), (x, y, z + .2)], [.095, .13], "quay_clay", 16)
            p.tube([(x, y, z + .17), (x, y, z + .215)], .142, "quay_clay", 16)
    # One pot fell over and broke.
    p.tube([(1.62, -.3, .13), (1.8, -.36, .13)], [.095, .13], "quay_clay", 16)
    for k in range(5):
        a = k * 1.4
        q = Vector((1.95 + .1 * cos(a), -.42 + .09 * sin(a), .008))
        p.add([q, q + Vector((.07 * cos(a), .06 * sin(a), .012)), q + Vector((.02, .07, .006))], [(0, 1, 2), (2, 1, 0)], "quay_clay")
    # The can.
    p.at(-.1, -.62, 0)
    p.tube([(0, 0, 0), (0, 0, .26)], .12, "zinc", 16)
    p.tube([(.1, 0, .05), (.3, 0, .24), (.4, 0, .33)], [.026, .018, .016], "zinc", 8)
    p.tube([(.39, 0, .32), (.42, 0, .35)], [.02, .05], "brass", 10)
    p.tube([(-.11, 0, .06), (-.24, 0, .18), (-.16, 0, .33), (0, 0, .36), (.09, 0, .26)], .011, "zinc", 6)
    p.at()
    # The spade stands in the pile, and the broom lies where it was put down.
    p.tube([(.3, .5, .18), (.34, .72, 1.22)], .017, "wood", 8)
    p.tube([(.27, .72, 1.23), (.41, .72, 1.23)], .016, "wood", 8)
    p.box((.3, .47, .12), (.17, .012, .26), "quay_bright")
    p.tube([(.55, -.55, .03), (1.95, -.95, .03)], .013, "wood", 8)
    p.box((.52, -.54, .035), (.08, .36, .05), "wood")
    for k in range(12):
        y = -.7 + k * .03
        p.box((.45, y, .03), (.09, .02, .035), "rope")
    return p.build()


def reel():
    """A hose on a stand by the riser, with a coil that was not wound up all the way."""
    p = Part("graft_quay_reel")
    for s in SIDES:
        p.beam((s * .3, -.3, .02), (s * .3, 0, .72), .05, "quay_enamel")
        p.beam((s * .3, .3, .02), (s * .3, 0, .72), .05, "quay_enamel")
        p.tube([(s * .24, 0, .72), (s * .26, 0, .72)], .36, "quay_enamel", 22)
    p.tube([(-.36, 0, .72), (.36, 0, .72)], .03, "quay_steel", 8)
    turn = []
    for k in range(9 * 14 + 1):
        a = k / 14 * tau
        turn.append((-.2 + .4 * k / (9 * 14), .25 * cos(a), .72 + .25 * sin(a)))
    p.tube(turn, .024, "quay_rubber", 6)
    p.tube([(.2, .25, .72), (.24, .28, .4), *bezier((.25, .32, .2), (.3, .45, -.02), (.45, .75, .025), (.75, .78, .025), 8), *bezier((.8, .77, .025), (1.3, .7, .025), (.7, .05, .025), (1.05, -.18, .025), 14), *bezier((1.09, -.2, .025), (1.3, -.32, .025), (1.5, -.3, .025), (1.75, -.2, .025), 8)], .024, "quay_rubber", 8)
    p.tube([(1.75, -.2, .025), (1.95, -.15, .03)], [.03, .014], "brass", 8)
    p.tube([(-.36, 0, .72), (-.36, 0, .56), (-.44, 0, .56)], .014, "quay_steel", 6)
    return p.build()


def mast():
    """The lattice mast of the folding sail: four legs on a block, a hub on top and the winch that folds the blades."""
    p = Part("graft_quay_mast")
    p.box((0, 0, .3), (3, 3, .6), "quay_concrete", .96)
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    at = lambda c, z: Vector((c[0] * (1.12 - .11 * z), c[1] * (1.12 - .11 * z), .6 + z))
    high, bays = 5.6, 5
    for c in corners:
        p.beam(at(c, 0), at(c, high), .13, "quay_steel")
        p.box((c[0] * 1.12, c[1] * 1.12, .63), (.4, .4, .06), "quay_steel")
        for dx in SIDES:
            for dy in SIDES:
                bolt(p, (c[0] * 1.12 + dx * .14, c[1] * 1.12 + dy * .14, .66), (0, 0, 1), .025)
    for k in range(4):
        a, b = corners[k], corners[(k + 1) % 4]
        for i in range(bays):
            z0, z1 = high * i / bays, high * (i + 1) / bays
            p.beam(at(a, z0), at(b, z1), .06, "quay_steel")
            p.beam(at(b, z0), at(a, z1), .06, "quay_steel")
            p.beam(at(a, z1), at(b, z1), .075, "quay_steel")
    p.box((0, 0, 6.3), (1.3, 1.3, .16), "quay_steel")
    for y in (-.62, .62):
        p.box((0, y, 6.9), (.5, .12, 1.3), "quay_steel", .7)
    p.tube([(0, -.95, 7.1), (0, .85, 7.1)], .15, "quay_bright", 18)
    p.tube([(0, .74, 7.1), (0, .8, 7.1)], .52, "quay_steel", 26)
    p.tube([(0, -.98, 7.1), (0, -.92, 7.1)], .26, "brass", 20)
    for k in range(26):
        a = k * tau / 26
        p.box((.54 * cos(a), .77, 7.1 + .54 * sin(a)), (.06, .05, .06), "quay_steel")
    # A chain runs from the wheel down to the winch.
    for x in (-.5, .5):
        p.tube([(x, .77, 7.1), (x * .36, .95, 1.55)], .014, "steel", 5)
    p.box((0, 1.0, 1.15), (.5, .35, .7), "quay_enamel")
    p.tube([(-.32, .95, 1.5), (.32, .95, 1.5)], .13, "quay_steel", 14)
    p.tube([(.32, .95, 1.5), (.45, .95, 1.5), (.45, .95, 1.78), (.6, .95, 1.78)], .018, "quay_bright", 8)
    p.box((0, 1.19, 1.2), (.26, .012, .16), "brass")
    # Rungs up one leg, for whoever greases the hub.
    for k in range(16):
        z = .4 + k * .33
        w = 1.12 - .11 * z
        p.tube([(-w - .02, -w - .02, .6 + z), (-w - .2, -w - .02, .6 + z), (-w - .2, -w + .3, .6 + z), (-w + .02, -w + .3, .6 + z)], .012, "quay_bright", 5, caps=False)
    return p.build()


BLADE = 10.6


def width(t):
    """Half the width of a blade, `t` of the way out."""
    return .12 + .72 * sin(pi * min(1, max(0, t)) ** .82) ** .8 * (1 - .12 * t)


def blade():
    """One narrow blade of amber glass in a steel rim, with a rib down the middle. It turns around the origin and points up."""
    p = Part("graft_quay_blade")
    rows = 20
    spine = [Vector((0, -.12 * sin(pi * k / rows), .3 + BLADE * k / rows)) for k in range(rows + 1)]
    rims = {s: [v + Vector((s * width(k / rows), .07 * (k / rows), 0)) for k, v in enumerate(spine)] for s in SIDES}
    for s in SIDES:
        verts = [v for a, b in zip(spine, rims[s]) for v in (a, b)]
        # One pane of the lattice of `amberGlass`, which has 45 columns and 13 rows, reaches from rib to rim and from bow to bow.
        uvs = [((u + .5) / 45, (k / 3 - .5) / 13) for k in range(rows + 1) for u in (0, 1)]
        p.add(verts, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2)[::s] for k in range(2, rows)], "quay_amber", True, uvs)
        p.add([v + Vector((0, .02, 0)) for v in verts], [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2)[::-s] for k in range(2, rows)], "quay_amber", True, uvs)
        p.tube(rims[s], [.045 - .015 * k / rows for k in range(rows + 1)], "quay_steel", 6)
    p.tube(spine, [.1 - .065 * k / rows for k in range(rows + 1)], "quay_steel", 8)
    for k in range(3, rows, 3):
        bow = [rims[-1][k], spine[k], rims[1][k]]
        p.tube(bow, .02, "brass", 5)
    p.tube([(0, -.05, 0), (0, .05, 0)], .3, "quay_steel", 18)
    p.box((0, 0, .42), (.24, .08, .7), "quay_steel")
    for z in (.45, .65):
        for y in SIDES:
            bolt(p, (0, y * .04, z), (0, y, 0), .03)
    return p.build()


def gate():
    """The way out of the orchard: two leaves folded back along the path, a steel plate to run over and a bar that drops across when no one is loading."""
    p = Part("graft_quay_gate")
    wide = 2
    for s in SIDES:
        # Hinge posts, heavier than those of the railing.
        p.tube([(s * wide, 0, 0), (s * wide, 0, 1.24)], .06, "orchards_steel", 12)
        p.blob((s * wide, 0, 1.25), (.07, .07, .045), "orchards_steel", rings=6, sides=12)
        p.box((s * wide, 0, .02), (.3, .3, .04), "orchards_steel")
        for dx in SIDES:
            for dy in SIDES:
                bolt(p, (s * wide + dx * .1, dy * .1, .04), (0, 0, 1), .02, "orchards_steel")
        # The leaf stands open towards the trees, and a hook keeps it there.
        x = s * (wide + .03)
        for y in (-.1, -1.72):
            p.box((x, y, .62), (.045, .05, 1.0), "orchards_enamel")
        for z in (.14, .62, 1.1):
            p.box((x, -.91, z), (.045, 1.67, .05), "orchards_enamel")
        for k in range(9):
            p.tube([(x, -.27 - k * .16, .14), (x, -.27 - k * .16, 1.1)], .011, "orchards_enamel", 6, caps=False)
        for z in (.3, .95):
            p.tube([(s * wide, -.02, z - .05), (s * wide, -.02, z + .05)], .078, "orchards_steel", 10)
            p.box((x, -.1, z), (.06, .16, .05), "orchards_steel")
        p.tube([(x, -1.68, .4), (s * (wide + .25), -1.7, .36), (s * (wide + .3), -1.7, .03)], .012, "orchards_steel", 6)
        p.box((x, -1.74, .72), (.06, .06, .18), "brass")
    # The plate, in two halves, runs a hand's width out over the edge.
    for s in SIDES:
        p.box((s * .93, -.35, .012), (1.84, 1.9, .024), "quay_plate")
        for k in range(5):
            for y in (-1.22, .5):
                bolt(p, (s * .93 - .8 + k * .4, y, .015), (0, 0, 1), .018, "orchards_steel")
    p.box((0, .64, -.01), (3.72, .07, .08), "quay_bright")
    for x in (-1.5, -.5, .5, 1.5):
        p.beam((x, .55, -.05), (x, .22, -.55), .06, "orchards_steel")
        p.box((x, .2, -.5), (.16, .04, .24), "orchards_steel")
    return p.build()


kit.PALETTE.update(quay_plate="#8a8378", quay_leaf="#8a6a2c", quay_rubber="#2f2b29", burlap="#786446", door_green="#386959")
MODELS = {"graft-quay-trunk": trunk, "graft-quay-deck": deck, "graft-quay-stair": stair, "graft-quay-beam": beam, "graft-quay-tub-0": lambda: tub(0), "graft-quay-tub-1": lambda: tub(1), "graft-quay-trolley": trolley, "graft-quay-litter-0": lambda: litter(1), "graft-quay-litter-1": lambda: litter(8), "graft-quay-trough-0": lambda: trough(0), "graft-quay-trough-1": lambda: trough(1), "graft-quay-tools": tools, "graft-quay-bench": bench, "graft-quay-reel": reel, "graft-quay-mast": mast, "graft-quay-blade": blade, "graft-quay-gate": gate}
