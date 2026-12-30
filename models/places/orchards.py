"""A citrus orchard with a fan, a packing floor and a short aerial ropeway."""

import math
import random
from functools import partial

from city import window
from kit import PALETTE, Part, bezier
from mathutils import Vector

PALETTE.update(orchards_citrus="#526326", orchards_shoot="#89923b", orchards_amber="#ffbd73", orchards_timber="#95836d", orchards_enamel="#38554a", orchards_fruit="#ff8c12", orchards_pine="#ce9861", orchards_roof="#879181", orchards_window="#ffb15f",
               orchards_concrete="#a89880", orchards_door="#93a88c", orchards_steel="#8c867c", orchards_track="#6f6156", orchards_soil="#5a4230", orchards_bark="#6b5744", orchards_shade="#1f2c12")
SIDES = (-1, 1)


def fan():
    p = Part("orchards_fan")
    p.tube([(0, 0, z) for z in (0, 1, 1.2, 8.9, 10)], [1.05, .96, .76, .46, .5], "orchards_steel", 16)
    for z, r in ((1, 1.04), (1.25, .85), (8.7, .6), (9.3, .58)):
        p.tube([(0, 0, z), (0, 0, z + .14)], r, "orchards_steel", 16)
    for i in range(4):
        p.at(rz=i * math.pi / 2 + math.pi / 4)
        p.tube([(7, 0, 1), (.38, 0, 8.9)], .095, "orchards_steel", 8)
        p.tube([(7, 0, 1), (5.8, 0, 2.44)], .17, "orchards_steel", 8)
        p.tube([(7, -.37, 1), (7, .37, 1)], .19, "rail")
        for s in SIDES:
            p.box((7, .24 * s, .94), (.55, .12, .64), "orchards_steel")
    p.at()
    p.tube([(0, -.78, 10), (0, .78, 10)], 1.02, "orchards_steel", 24)
    p.tube([(0, -.93, 10), (0, .93, 10)], .52, "brass", 24)
    # Each scallop has its own bowed edge and shares a tapered rib with its neighbour.
    for i in range(9):
        verts, uvs, faces = [], [], []
        for j in range(10):
            t = j / 9
            for k in range(9):
                u = k / 8
                a = (i + u) * math.pi / 9
                bow = math.sin(u * math.pi)
                radius = .66 + 21.1 * t + 1.01 * bow * t**3
                verts.append((radius * math.cos(a), 3 * t**2 - .3 * bow * t, 10 + .78 * radius * math.sin(a) + .85 * bow * t**3))
                uvs.append(((i + u) / 9, t))
                n = len(verts) - 1
                if j and k:
                    faces.append((n - 10, n - 9, n, n - 1))
        p.add(verts, faces, "orchards_amber", True, uvs)
        for k in ([0, 8] if i == 8 else [0]):
            p.tube(verts[k::9], [.19 - .014 * j for j in range(10)], "orchards_steel", 8)
        for j in (2, 4, 6, 8, 9):
            p.tube(verts[j * 9:j * 9 + 9], .075 if j == 9 else .05, "brass", 6)
    return p.build()


def leaf(p, at, out, rng, size, mat, fine=False):
    """One blade from `at` towards `out`, folded along the midrib with its tip hanging. A fine one has a round outline."""
    out = out.normalized()
    side = out.cross(Vector((rng.uniform(-.5, .5), rng.uniform(-.5, .5), 1))).normalized()
    up = side.cross(out)
    # Along the midrib: how far, how wide on each side, and how high the rib and the edges are.
    rows = [(.16, .13, .02, .06), (.42, .2, .03, .09), (.72, .15, 0, .05)] if fine else [(.38, .25, 0, .09), (.72, .19, -.03, 0)]
    spots = [(0, 0, 0)] + [spot for along, wide, rib, edge in rows for spot in ((along, 0, rib), (along, wide, edge), (along, -wide, edge))] + [(1, 0, -.18)]
    last = len(spots) - 1
    faces = [(0, 1, 2), (0, 3, 1), (last - 3, last, last - 2), (last - 3, last - 1, last)]
    for k in range(1, last - 3, 3):
        faces += [(k, k + 3, k + 4, k + 1), (k, k + 2, k + 5, k + 3)]
    p.add([at + (out * along + side * across + up * lift) * size for along, across, lift in spots], faces, mat, True, [(along, .5 + across * 2) for along, across, _ in spots])


def crown(p, rng, lobes, leaves, fruit, size=.27, fine=False):
    """Leaves in rosettes around dark cores, so that a crown is full without a leaf in every place."""
    for c, r in lobes:
        core = r * (.5 if fine else .36)
        p.blob(c, (core, core, core * .9), "orchards_shade", bumps=.35, freq=2, seed=int(c.x * 50), rings=6, sides=9)
    total = sum(r * r for _, r in lobes)
    for c, r in lobes:
        hidden = lambda q: any(o is not c and (q - o).length < k * .8 for o, k in lobes)
        for i in range(round(leaves / 5 * r * r / total)):
            z = 1 - 1.75 * rng.random()
            a = rng.uniform(0, math.tau)
            d = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z))
            tip = c + d * r * rng.uniform(.74 if fine else .5, 1.06)
            if hidden(tip):
                continue
            young = rng.random() < .24 + .3 * max(0, z)
            axis = (d + Vector((0, 0, .55))).normalized()
            for k in range(5):
                b = a + k * 2.4
                spread = Vector((math.cos(b), math.sin(b), rng.uniform(-.25, .35)))
                leaf(p, tip - axis * .05 * k, axis * rng.uniform(.35, .95) + spread * .8, rng, size * rng.uniform(.7, 1.2), "orchards_shoot" if young and k < 3 else "orchards_citrus", fine)
        for i in range(round(fruit * r * r / total)):
            z = rng.uniform(-.75, .5)
            a = rng.uniform(0, math.tau)
            d = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z))
            q = c + d * r * 1.05
            if not hidden(q):
                for k in range(rng.choice([1, 1, 2, 3])):
                    p.blob(q + Vector((.07 * math.cos(2.4 * k + a), .07 * math.sin(2.4 * k + a), -.045 * k)), (.062, .062, .059), "orchards_fruit", rings=8 if fine else 5, sides=12 if fine else 7)


def habit(kind, rng):
    """How a tree has grown: its trunk and how thick that is, the fork, and the lobes of its crown."""
    rand = rng.uniform
    ring = lambda count, near, far, low, high, small, big, start=0: [
        (Vector((r * math.cos(a), r * math.sin(a), rand(low, high))), rand(small, big))
        for a, r in ((start + i * math.tau / count + rand(-.25, .25), rand(near, far)) for i in range(count))]
    if kind == 1:
        # Opened up like a bowl, so that light gets into the middle. The limbs part low.
        fork = Vector((rand(-.06, .06), rand(-.06, .06), .5))
        return bezier((0, 0, -.1), (.05, .05, .15), (0, 0, .35), fork, 4), 1.25, fork, ring(6, .92, 1.12, 1.3, 1.85, .46, .62)
    if kind == 2:
        # Never topped. It has grown tall and leans, and lost its lowest limbs on one side.
        fork = Vector((.3, .1, 1.15))
        lobes = [(Vector((.5, .15, 2.95)), .5), (Vector((.42, .05, 2.4)), .66)] + ring(3, .5, .66, 1.75, 2.1, .5, .62, .5)
        return bezier((0, 0, -.1), (-.1, 0, .35), (.1, .1, .8), fork, 5), 1, fork, [(c + Vector((.28, .08, 0)) * (c.z < 2.3), r) for c, r in lobes]
    if kind == 3:
        # Planted a year or two ago.
        fork = Vector((.02, 0, .95))
        return bezier((0, 0, -.1), (.02, 0, .3), (-.02, 0, .6), fork, 4), .3, fork, [(Vector((.02, 0, 1.5)), .34), (Vector((.16, .1, 1.22)), .27), (Vector((-.16, -.05, 1.18)), .25)]
    if kind == 4:
        # An old one that was cut back hard and has started over, more on one side than on the other.
        fork = Vector((-.05, .05, .8))
        return bezier((0, 0, -.1), (.12, 0, .2), (-.12, .1, .5), fork, 4), 1.35, fork, [(Vector((-.7, .3, 1.5)), .62), (Vector((-.4, -.45, 1.95)), .58), (Vector((.1, .5, 1.8)), .54), (Vector((.72, -.25, 1.4)), .46)]
    # Pruned to a round head 3 m high.
    fork = Vector((rand(-.1, .1), rand(-.1, .1), .72))
    trunk = bezier((0, 0, -.1), (rand(-.15, .15), .1, .2), (-.1, rand(-.1, .1), .5), fork, 4)
    return trunk, 1, fork, [(Vector((rand(-.1, .1), rand(-.1, .1), 2.28)), .72)] + ring(5, .62, .82, 1.2, 1.65, .6, .74)


def tree(kind, distance="middle"):
    """A citrus tree on a short scarred trunk, in one of the shapes of `habit`. From near it has every leaf, from far none."""
    p = Part("orchards_tree")
    rng = random.Random(kind)
    trunk, stout, fork, lobes = habit(kind, rng)
    # Smaller crowns have fewer leaves, or they would be denser than the others.
    full = min(1, sum(r * r for _, r in lobes) / 2.7)
    girth = [.19, .14, .12, .12, .13]
    p.tube(trunk, [stout * girth[min(4, i)] for i in range(len(trunk))], "orchards_bark", 8)
    if kind == 4:
        # The trunk has healed over in a knot where the limbs were cut.
        p.blob(fork, (.2, .2, .17), "orchards_bark", bumps=.3, freq=2, seed=3, rings=7, sides=10)
    for c, _ in lobes:
        limb = min(1.1, stout)
        p.tube(bezier(fork - Vector((0, 0, .1)), fork + Vector((c.x * .5, c.y * .5, .1)), fork.lerp(c, .6), c, 3), [limb * r for r in (.085, .065, .045, .02)], "orchards_bark", 6, caps=False)
    if kind == 3:
        # A stake holds it up against the wind, with a tie of rope.
        p.tube([(.17, .05, -.1), (.15, .05, 1.25)], .026, "orchards_timber", 6)
        p.tube([(.17, .07, .82), (.0, .035, .84), (-.04, 0, .84), (.0, -.035, .84), (.17, .02, .82)], .012, "rope", 5)
    if kind == 4:
        # Pale ends show where the limbs were sawn off.
        for x, y, z, r in ((.38, .22, 1.02, .075), (-.02, -.3, 1.16, .065), (.1, .04, 1.22, .085)):
            end = Vector((x, y, z))
            p.tube([fork - Vector((0, 0, .12)), fork.lerp(end, .6), end], [r * 1.25, r * 1.05, r], "orchards_bark", 8)
            out = (end - fork).normalized()
            p.tube([end, end + out * .006], r * .86, "orchards_timber", 10)
    if distance == "near":
        if kind != 3:
            for i in range(6):
                p.at(rz=i * 2.4)
                p.tube([(.06, 0, .21), (.19, 0, .085), (.35, .08, .052), (.45 + i * .03, .06, .01)], [stout * r for r in (.09, .07, .043, .014)], "orchards_bark", 5, caps=False)
            p.at()
        crown(p, rng, lobes, 3600 * full, 38 * full if kind != 3 else 3, .25, True)
    elif distance == "middle":
        crown(p, rng, lobes, 1000 * full, 38 * full if kind != 3 else 3, .42 if kind != 3 else .3)
    else:
        for c, r in lobes:
            p.blob(c, (r * .85, r * .85, r * .8), "orchards_shade", bumps=.35, freq=2, seed=int(c.x * 50), rings=6, sides=9)
    return p.build()


def stump():
    """What is left of a tree that was felled, with the sawdust and the hole for the next one beside it."""
    p = Part("orchards_stump")
    rim = [(.15 + .025 * math.sin(3 * a) + .012 * math.sin(7 * a), a) for a in (math.tau * i / 18 for i in range(18))]
    rows = [(1.5, -.05), (1.12, .06), (1, .2), (.96, .23)]
    verts = [(r * k * math.cos(a), r * k * math.sin(a), z) for k, z in rows for r, a in rim]
    p.add(verts, [(i * 18 + j, i * 18 + (j + 1) % 18, i * 18 + 18 + (j + 1) % 18, i * 18 + 18 + j) for i in range(3) for j in range(18)], "orchards_bark", True)
    p.add(verts[-18:], [tuple(range(18))], "orchards_timber")
    for i in range(5):
        p.at(rz=i * 2.4)
        p.tube([(.1, 0, .12), (.24, 0, .05), (.42 + .04 * i, .07, -.02)], [.075, .05, .015], "orchards_bark", 5, caps=False)
    p.at()
    # Earth thrown up around a hole, and a spade left in it.
    for i in range(15):
        a = i * math.tau / 15
        r = .1 + .035 * math.sin(i * 2.7)
        p.blob((.02 + .34 * math.cos(a), .78 + .3 * math.sin(a), 0), (r * 1.4, r * 1.2, r), "orchards_soil", bumps=.4, freq=2, seed=i, rings=5, sides=8)
    p.tube([(0, .78, .015), (0, .78, .02)], .27, "orchards_shade", 14)
    p.beam((.36, .95, .1), (.52, 1.0, .98), .035, "orchards_timber")
    p.beam((.45, 1.06, .98), (.59, .94, .98), .035, "orchards_timber")
    p.at(.35, .945, .02, rz=.3, ry=.18)
    p.box((0, 0, .06), (.02, .2, .3), "orchards_steel")
    p.at()
    return p.build()


def hedge():
    """A low branch of citrus that leans over a railing."""
    p = Part("orchards_hedge")
    rng = random.Random(77)
    lobes = [(Vector((i * .62 - .93, rng.uniform(-.1, .1), rng.uniform(.42, .7))), rng.uniform(.4, .52)) for i in range(4)]
    crown(p, rng, lobes, 2000, 10, .19, True)
    return p.build()


def shed():
    p = Part("orchards_shed")
    # The sliding door runs outside the south wall.
    for y in (-4.5, 4.5):
        for i in range(48):
            x = (i - 23.5) * .25
            if y > 0 or abs(x - 2) > 1.5:
                p.box((x, y, 1.58), (.25, .16, 3.16), "orchards_timber")
                p.box((x + .125, y, 1.58), (.022, .166, 3.16), "wood")
        for i in range(8):
            window(p, -5.25 + 1.5 * i, y - .1, 3.59, 1.5, .83, "orchards_window", 3, "orchards_timber")
        for z in (3.15, 4):
            p.box((0, y, z), (12.2, .25, .16), "orchards_timber")
        for x in (-5.94, .5, 3.5, 5.94):
            p.box((x, y, 1.57), (.16, .3, 3.14), "orchards_timber")
    for x in (-.88, .31):
        p.box((x, -4.79, 3.04), (.13, .1, .32), "orchards_steel")
        p.tube([(x, -4.9, 3.15), (x, -4.7, 3.15)], .08, "brass")
    p.box((1.15, -4.74, 3.1), (5.3, .12, .12), "orchards_steel")
    for i in range(8):
        p.box((-.95 + .19 * i, -4.74, 1.53), (.183, .11, 3), "orchards_door")
    for z in (.16, 1.5, 2.9):
        p.box((-.3, -4.83, z), (1.54, .1, .13), "orchards_timber")
    for s in SIDES:
        p.at()
        p.beam((-.96, -4.84, 1.5 + s * 1.35), (.41, -4.84, 1.5), .105, "orchards_timber")
        p.box((-.3 + .7 * s, -4.83, 1.54), (.11, .1, 3), "orchards_timber")
        x = 6 * s
        for i in range(36):
            y = (i - 17.5) * .25
            h = 5.5 - 1.5 * abs(y + 2) / (2.5 if y < -2 else 6.5)
            p.box((x, y, .62), (.16, .25, 1.24), "orchards_timber")
            p.box((x, y, (h + 2.9) / 2), (.16, .25, h - 2.9), "orchards_timber")
            p.box((x, y + .125, .62), (.166, .022, 1.24), "wood")
            p.box((x, y + .125, (h + 2.85) / 2), (.166, .022, h - 2.95), "wood")
        for y in range(-3, 4, 3):
            p.at(x, y, rz=s * math.pi / 2)
            window(p, 0, -.13, 2.07, 3, 1.7, "orchards_window", 5, "orchards_timber")
        p.at()
        for z in (1.25, 2.9, 4):
            p.box((x, 0, z), (.27, 9.2, .14), "orchards_timber")
        run = 2.5 if s == -1 else 6.5
        length = math.hypot(run, 1.5) + .52
        p.at(0, -2, 5.5, rx=-s * math.atan(1.5 / run))
        p.box((0, s * length / 2, 0), (13, length, .15), "orchards_roof")
        for i in range(-13, 14):
            p.box((i * .5, s * length / 2, .1), (.05, length, .07), "orchards_roof")
    p.at()
    p.tube([(-6.55, -2, 5.55), (6.55, -2, 5.55)], .12, "orchards_roof")
    for x in (-5.8, -3, 0, 3.6, 5.8):
        p.box((x, 0, 3.91), (.18, 9, .2), "orchards_timber")
        for s in SIDES:
            p.beam((x, s * 4.42, 3.9), (x, -2, 5.45), .16, "orchards_timber")
            p.beam((x, s * 4.42, 2.45), (x, s * 3, 3.91), .14, "orchards_timber")
    rng = random.Random(8)
    for i in range(80):
        x, y = rng.uniform(-1.3, 3.2), 1 + rng.gauss(0, .2)
        p.blob((x, y, 1.07 + .13 * rng.random() * max(0, 1 - abs(y - 1) * 2)), (.085, .085, .085), "orchards_fruit", rings=5, sides=7)
    for z in (1.1, 1.75, 2.4):
        p.box((1.2, 4.12, z), (6.5, .5, .05), "orchards_timber")
        for i in range(7):
            if (i * 3 + round(z * 4)) % 4:
                p.box((-1.6 + i * .92, 4.1, z + .2), (.62, .4, .34), "orchards_pine")
                p.box((-1.6 + i * .92, 4.1, z + .38), (.54, .33, .04), "orchards_fruit")
    for x in (-2, 1.2, 4.4):
        p.box((x, 4.1, 1.35), (.08, .5, 2.7), "orchards_timber")
    for x, y in ((3.6, -3.9), (0, .8), (3.6, 2)):
        p.tube([(x, y, 3.9), (x, y, 2.7)], .018, "orchards_steel", 6)
        p.tube([(x, y, 2.65), (x, y, 2.85)], [.32, .09], "brass")
        p.blob((x, y, 2.64), (.25, .25, .058), "lamp")
    return p.build()


def picking():
    """A tripod ladder, a willow basket and the pruning saw."""
    p = Part("picking")
    for s in SIDES:
        p.beam((s * .42, 0, 0), (s * .2, .74, 2.6), .065, "orchards_pine")
    for i in range(1, 10):
        t = i / 10
        p.box((0, .74 * t, 2.6 * t), (.89 - .44 * t, .11, .046), "orchards_timber")
    p.beam((0, .74, 2.34), (0, 1.65, .7), .07, "orchards_pine")
    p.box((0, .74, 2.34), (.52, .12, .1), "orchards_enamel")
    p.at(.67, .14, 0, rz=.42)
    p.tube([(0, 0, .01), (0, 0, .34)], [.2, .285], "orchards_pine", 15, caps=False)
    for i in range(6):
        z = .04 + .059 * i
        p.tube([(0, 0, z), (0, 0, z + .019)], .22 + z * .24, "wood", 15, caps=False)
    p.tube([(.27 * math.cos(i * math.pi / 12), 0, .33 + .29 * math.sin(i * math.pi / 12)) for i in range(13)], .018, "wood", 5)
    p.blob((0, 0, .245), (.26, .26, .083), "orchards_shade", rings=4, sides=10)
    rng = random.Random(67)
    for i in range(19):
        r = .049 * math.sqrt(i)
        p.blob((r * math.sin(i * 2.4), r * math.cos(i * 2.4), .38 - r * .31), (.055, .055, .057), "orange" if i % 3 else "orchards_fruit", rings=4, sides=7)
    for i in range(6):
        p.blob((rng.uniform(-1.3, .6), rng.uniform(-.74, -.36), .054), (.055, .055, .057), "orange", rings=4, sides=7)
    p.at(-.33, .22, .805, rz=.12)
    p.box((0, 0, 0), (.21, .07, .04), "livery")
    p.box((.29, 0, 0), (.4, .056, .006), "zinc")
    for i in range(16):
        x = .11 + i * .023
        p.add([(x, -.025, 0), (x + .012, -.047, 0), (x + .023, -.025, 0)], [(0, 1, 2)], "zinc")
    return p.build()


def apiary():
    p = Part("hives")
    for i in range(3):
        p.at(i * .91, .12 * i, 0, rz=.13 * i)
        for x in (-.22, .22):
            p.box((x, 0, .15), (.09, .57, .3), "wood")
        for j in range(3):
            z = .41 + j * .235
            p.box((0, 0, z), (.6, .59, .226), ("orchards_enamel", "orchards_pine", "cream")[(i + j) % 3])
            p.box((0, -.303, z), (.19, .026, .041), "wood")
        p.box((0, -.085, .28), (.66, .78, .06), "wood")
        p.box((0, 0, 1.04), (.7, .69, .085), "zinc")
    return p.build()


def irrigation():
    """A gate valve on the riser from below the paving."""
    p = Part("irrigation")
    p.tube([(0, 0, -.72), (0, 0, .02), (0, .25, .02)], .047, "orchards_enamel", 8)
    p.tube([(0, 0, -.02), (0, 0, .185)], [.095, .045], "collar", 9)
    p.tube([(.142 * math.cos(i * math.pi / 8), .142 * math.sin(i * math.pi / 8), .19) for i in range(17)], .018, "livery", 5)
    for a in (0, math.pi / 2):
        p.beam((-.14 * math.cos(a), -.14 * math.sin(a), .19), (.14 * math.cos(a), .14 * math.sin(a), .19), .023, "livery")
    return p.build()


def creeper():
    p = Part("creeper")
    rng = random.Random(74)
    for i in range(7):
        at = Vector((rng.uniform(-.37, .37), -.05, 0))
        for j in range(rng.randrange(10, 38)):
            leaf(p, at, Vector((rng.uniform(-1, 1), -.43, rng.uniform(-.65, .28))), rng, rng.uniform(.13, .22), "orchards_shoot" if j % 5 == 0 else "orchards_citrus", True)
            at += Vector((rng.uniform(-.05, .05), 0, -.09))
    return p.build()


def rim():
    """Ivy over the edge of a bed, fallen leaves on the soil and the path. The soil is on the +Y side."""
    p = Part("orchards_rim")
    rng = random.Random(506)
    for i in range(12):
        x = rng.gauss(-.35, .3)
        at = Vector((x, .3, .02))
        length = rng.uniform(.1, .62) * math.exp(-((x + .35) * 1.6) ** 2)
        while at.z > -length:
            leaf(p, at, Vector((rng.uniform(-1, 1), -rng.uniform(.1, .7), rng.uniform(-.7, .5))), rng, rng.uniform(.07, .13), "orchards_shoot" if rng.random() < .3 else "orchards_citrus", True)
            at += Vector((rng.uniform(-.05, .05), -.07 if at.y > -.02 else 0, 0 if at.y > -.02 else -.04))
    for i in range(70):
        soil = i < 46
        y = rng.uniform(.25, .96) if soil else -.03 - abs(rng.gauss(0, .3))
        p.at(rng.uniform(-.94, .94), y, -.095 if soil else -.793, rz=rng.uniform(0, math.tau), scale=rng.uniform(.4, 1))
        p.add([(0, 0, 0), (.065, .038, .011), (.14, 0, 0), (.065, -.038, .01)], [(0, 3, 2, 1)], rng.choice(["orchards_shoot", "orange", "wood"]))
    return p.build()


def pier():
    """The head of a pier, 12 m high, with half a vault on both sides. It reaches 8 m each way, where the next one takes over."""
    p = Part("orchards_pier")
    steps, levels = 18, 8
    wide = lambda down: 2.2 + 2.3 * (1 - math.sqrt(1 - max(0, 1 - down / 6) ** 2))
    for s in SIDES:
        curve = []
        for i in range(steps + 1):
            # Even steps around the ellipse.
            a = i / steps * math.pi / 2
            curve.append((s * (8 - 6.4 * math.sin(a)), 12 - 11.5 * math.cos(a)))
        curve.append((0, 12))
        for d in SIDES:
            verts = [(d * wide(down * k / levels), y, -down * k / levels) for y, down in curve for k in range(levels + 1)]
            n = levels + 1
            p.add(verts, [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k)[::s * d] for i in range(steps + 1) for k in range(levels)], "orchards_concrete", True)
        soffit = [(d * wide(down), y, -down) for y, down in curve for d in SIDES]
        p.add(soffit, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)[::s] for i in range(steps)], "orchards_concrete", True)
        p.add([(-4.5, s * 8, 0), (4.5, s * 8, 0), (4.5, s * 8, -.5), (-4.5, s * 8, -.5)], [(0, 1, 2, 3)], "orchards_concrete")
    return p.build()


def wheel(p, x, y, z, k=1.0):
    """A grooved wheel that turns on an axle along x."""
    for r, w, mat in ((.31, .16, "orchards_track"), (.2, .24, "orchards_enamel"), (.1, .4, "orchards_steel"), (.06, .48, "orchards_track")):
        p.tube([(x - w * k / 2, y, z), (x + w * k / 2, y, z)], r * k, mat, 20)
    for s in SIDES:
        p.tube([(x + s * .055 * k, y, z), (x + s * .1 * k, y, z)], .35 * k, "orchards_track", 24)


def girder(p, a, b, wide, deep, mat="orchards_enamel"):
    """A riveted H-beam from a to b."""
    a, b = Vector(a), Vector(b)
    rise = b - a
    p.at(*a, rz=math.atan2(rise.y, rise.x), ry=math.acos(rise.z / rise.length))
    p.box((0, 0, rise.length / 2), (wide, .09, rise.length), mat)
    for d in SIDES:
        p.box((d * wide / 2, 0, rise.length / 2), (.07, deep, rise.length), mat)
        for z in range(int(rise.length / .45)):
            for e in SIDES:
                p.tube([(d * (wide / 2 + .02), e * deep * .3, .3 + z * .45), (d * (wide / 2 + .06), e * deep * .3, .3 + z * .45)], .026, mat, 6)
    p.at()


def footing(p, x, y, z, wide, deep):
    p.box((x, y, z + .05), (wide, deep, .1), "orchards_enamel")
    for dx in (-1, 0, 1):
        for dy in SIDES:
            p.tube([(x + dx * (wide / 2 - .1), y + dy * (deep / 2 - .09), z + .1), (x + dx * (wide / 2 - .1), y + dy * (deep / 2 - .09), z + .2)], .055, "orchards_steel", 6)


TURN = math.atan2(23, 5)  # the way the cable leaves, from `feeder` in orchards.ts


def frame():
    p = Part("orchards_frame")
    across, along = Vector((math.cos(TURN), -math.sin(TURN), 0)), Vector((math.sin(TURN), math.cos(TURN), 0))
    ends = []
    for s in SIDES:
        foot = Vector((s * 1.6, s * 1.2 - .7, .8))
        top = -s * .5 * across + s * .42 * along + Vector((0, 0, 5.5))
        ends.append(foot.lerp(top, .74))
        p.box((foot.x, foot.y, .4), (1.34, 1.34, .8), "orchards_concrete", .84)
        footing(p, foot.x, foot.y, .8, 1.06, .96)
        girder(p, foot + Vector((0, 0, .06)), top, .58, .5)
        # Cheeks hold the axle where the leg ends, and the wheel turns beside them.
        p.at(top.x, top.y, 0, rz=-TURN)
        p.tube([(-.3, 0, 5.5), (-.2, 0, 5.5)], .47, "orchards_enamel", 24)
        p.tube([(.2, 0, 5.5), (.3, 0, 5.5)], .47, "orchards_enamel", 24)
        p.tube([(-.36, 0, 5.5), (.36, 0, 5.5)], .15, "orchards_steel", 6)
        wheel(p, 0, 0, 5.5, 1.62)
        # The rope comes down behind the wheel to a stack of iron slabs, about a tonne, that keeps it taut wherever the crate is.
        p.at(top.x - .53 * along.x, top.y - .53 * along.y, 0, rz=-TURN)
        for i in range(5):
            p.tube([(0, 0, .45 + i * .12), (0, 0, .56 + i * .12)], .28, "orchards_track", 20)
        p.tube([(0, 0, .39), (0, 0, 1.2)], .04, "orchards_steel", 8)
        for z in (.39, 1.05):
            p.tube([(0, 0, z), (0, 0, z + .06)], .09, "orchards_steel", 6)
        p.box((0, 0, 1.24), (.09, .15, .16), "orchards_enamel")
        p.tube([(-.08, 0, 1.27), (.08, 0, 1.27)], .025, "orchards_steel", 8)
        p.tube([(0, 0, 1.3), (0, 0, 1.52)], [.07, .042], "orchards_steel", 10)
        p.at()
    girder(p, *ends, .34, .3)
    return p.build()


def receiver():
    p = Part("orchards_receiver")
    footing(p, 0, .6, .5, 1.3, 1.3)
    for s in SIDES:
        for d in SIDES:
            girder(p, (s * .5, .6 + d * .5, .56), (s * .28, .6 + d * .24, 4.15), .26, .3)
    for z, w in ((1.5, .82), (2.7, .66), (3.75, .6)):
        for s in SIDES:
            p.box((0, .6 + s * w * .48, z), (w, .06, .2), "orchards_enamel")
            p.box((s * w * .48, .6, z), (.06, w, .2), "orchards_enamel")
    p.box((0, .6, 2.3), (.46, .46, 3.5), "orchards_enamel", .8)
    p.box((0, .6, 4.2), (.86, .86, .12), "orchards_enamel")
    for s in SIDES:
        p.box((s * .3, .1, 3.7), (.08, 1.3, .32), "orchards_enamel")
        p.beam((s * .3, .5, 2.6), (s * .3, -.2, 3.62), .13, "orchards_enamel")
        wheel(p, s * .5, 0, 3.7, 1.35)
    p.tube([(-.54, .6, 1.25), (.54, .6, 1.25)], .36, "orchards_track", 18)
    for s in SIDES:
        p.tube([(s * .54, .6, 1.25), (s * .61, .6, 1.25)], .45, "orchards_track", 18)
    return p.build()


def post():
    p = Part("orchards_post")
    p.box((0, 0, .02), (.24, .24, .04), "orchards_steel")
    for x in SIDES:
        for y in SIDES:
            p.tube([(x * .08, y * .08, .04), (x * .08, y * .08, .075)], .02, "orchards_steel", 6)
    p.tube([(0, 0, .02), (0, 0, .09)], .06, "orchards_steel", 10)
    p.tube([(0, 0, .04), (0, 0, 1.1)], .036, "orchards_steel", 10)
    for z in (.58, 1.08):
        p.tube([(-.075, 0, z), (.075, 0, z)], .054, "orchards_steel", 10)
    return p.build()


def rail():
    """Two pipes between posts 2 m apart."""
    p = Part("orchards_rail")
    for z, r in ((.58, .028), (1.08, .04)):
        p.tube([(-1, 0, z), (1, 0, z)], r, "orchards_steel", 10, caps=False)
    return p.build()


def vine():
    """Ivy that has grown over an edge and hangs down along the wall behind +Y."""
    p = Part("orchards_vine")
    rng = random.Random(91)
    for i in range(15):
        x = rng.gauss(0, .42)
        length = rng.uniform(.5, 2.5) * math.exp(-(x * 1.1) ** 2)
        at = Vector((x, -.04, .34))
        while at.z > -length:
            leaf(p, at, Vector((rng.uniform(-.9, .9), -rng.uniform(.3, .9), rng.uniform(-.9, .2))), rng, rng.uniform(.11, .19), "orchards_shoot" if rng.random() < .3 else "orchards_citrus", True)
            at += Vector((rng.uniform(-.06, .06), 0, -rng.uniform(.045, .085)))
            at.y = -.04 - .1 * rng.random()
    return p.build()


def bin_model():
    p = Part("orchards_bin")
    bin_slats(p, 0)
    return p.build()


def bin_slats(p, base):
    rng = random.Random(32)
    for i in range(4):
        for s in SIDES:
            p.box((0, .38 * s, base + .115 + i * .19), (1.18, .045, .152), "orchards_pine")
            p.box((.575 * s, 0, base + .115 + i * .19), (.05, .74, .152), "orchards_pine")
    for s in SIDES:
        for d in SIDES:
            p.box((s * .53, d * .33, base + .4), (.085, .08, .8), "orchards_timber")
            for z in (.11, .68):
                p.tube([(s * .53, d * .399, base + z), (s * .53, d * .41, base + z)], .02, "steel", 6)
    p.box((0, 0, base + .046), (1.16, .76, .055), "wood")
    p.box((0, 0, base + .365), (1.03, .64, .59), "orange")
    for i in range(6):
        for j in range(4):
            p.blob(((i - 2.5) * .173, (j - 1.5) * .16, base + .73 + rng.uniform(-.03, .05)),
                   (.09, .09, .09), "orchards_fruit", rings=5, sides=8)


def carrier():
    p = Part("orchards_carrier")
    for s in SIDES:
        p.box((s * .5, 0, .1), (.09, 1.25, .16), "orchards_enamel")
        p.box((0, s * .42, .06), (1.1, .1, .1), "orchards_enamel")
        for d in SIDES:
            y = d * .46
            p.tube([(s * .5 - .07, y, .17), (s * .5 + .07, y, .17)], .19, "orchards_track", 14)
            p.tube([(s * .5 - .1, y, .17), (s * .5 + .1, y, .17)], .06, "orchards_steel", 8)
            p.beam((s * .5, d * .42, .05), (s * .36, d * .5, -.98), .05, "orchards_track")
    p.at(rz=math.pi / 2)
    bin_slats(p, -1.76)
    return p.build()


MODELS = {
    "orchards-picking": picking,
    "orchards-creeper": creeper,
    "orchards-apiary": apiary,
    "orchards-valve": irrigation,
    "orchards-fan": fan,
    "orchards-shed": shed,
    "orchards-pier": pier,
    "orchards-frame": frame,
    "orchards-receiver": receiver,
    "orchards-carrier": carrier,
    "orchards-bin": bin_model,
    "orchards-rim": rim,
    "orchards-hedge": hedge,
    "orchards-post": post,
    "orchards-rail": rail,
    "orchards-vine": vine,
    "orchards-stump": stump,
    **{f"orchards-tree-{i}": partial(tree, i) for i in range(5)},
    **{f"orchards-tree-near-{i}": partial(tree, i, "near") for i in range(5)},
    "orchards-tree-far": partial(tree, 0, "far"),
}
