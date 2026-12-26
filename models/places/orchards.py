"""A citrus orchard with a fan, a packing floor and a short aerial ropeway."""

import math
import random
from functools import partial

from city import window
from kit import PALETTE, Part, bezier
from mathutils import Vector

PALETTE.update(orchard_citrus="#526326", orchard_shoot="#89923b", orchard_amber="#ffbd73", orchard_timber="#95836d", orchard_enamel="#38554a", orchard_fruit="#ff8c12", orchard_pine="#ce9861", orchard_roof="#879181")
SIDES = (-1, 1)


def fan():
    p = Part("orchards_fan")
    p.tube([(0, 0, z) for z in (0, 1, 1.2, 8.9, 10)], [1.05, .96, .76, .46, .5], "steel", 16)
    for z, r in ((1, 1.04), (1.25, .85), (8.7, .6), (9.3, .58)):
        p.tube([(0, 0, z), (0, 0, z + .14)], r, "zinc", 16)
    for i in range(4):
        p.at(rz=i * math.pi / 2 + math.pi / 4)
        p.tube([(7, 0, 1), (.38, 0, 8.9)], .095, "zinc", 8)
        p.tube([(7, 0, 1), (5.8, 0, 2.44)], .17, "steel", 8)
        p.tube([(7, -.37, 1), (7, .37, 1)], .19, "rail")
        for s in SIDES:
            p.box((7, .24 * s, .94), (.55, .12, .64), "steel")
    p.at()
    p.tube([(0, -.78, 10), (0, .78, 10)], 1.02, "steel", 24)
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
        p.add(verts, faces, "orchard_amber", True, uvs)
        for k in ([0, 8] if i == 8 else [0]):
            p.tube(verts[k::9], [.19 - .014 * j for j in range(10)], "steel", 8)
        for j in (2, 5, 8, 9):
            p.tube(verts[j * 9:j * 9 + 9], .056 if j == 9 else .035, "brass", 6)
    return p.build()


def tree(seed):
    p = Part("orchards_tree")
    rng = random.Random(seed)
    rand = rng.uniform
    trunk = bezier((0, 0, -.1), (rand(-.25, .25), .12, .54), (-.1, -.1, 1), (0, 0, 1.7), 6)
    p.tube(trunk, [.19, .14, .13, .11, .09, .07, .05], "trunk", 9)
    for i in range(10):
        a = i * 2.4 + rand(-.25, .25)
        r = rand(.84, 1.18) if i < 7 else rand(.22, .56)
        c = Vector((r * math.cos(a), r * math.sin(a), rand(1.38, 2.14) if i < 7 else rand(2.22, 2.55)))
        p.tube([trunk[2 + i % 3], c * .57 + Vector((0, 0, .16)), c], [.078, .049, .02], "trunk", 6)
        for j in range(12):
            b = 2.4 * j
            end = c + Vector((.46 * math.cos(b), .46 * math.sin(b), rand(-.36, .44)))
            p.tube([c, end], [.022, .009], "trunk", 4, caps=False)
            if j % 4 == 0:
                p.blob(end - Vector((0, 0, .105)), (.109, .109, .112), "orchard_fruit", rings=4, sides=7)
            # Fold along the midrib, then curl the tip down.
            for k in range(8):
                p.at(*c.lerp(end, .35 + .09 * k), rz=b + rand(-1.8, 1.8), ry=rand(-.93, .66), rx=rand(-.86, .86), scale=rand(.76, 1.27))
                p.add([(0, 0, 0), (.13, .078, .014), (.15, 0, .052), (.13, -.078, .014), (.31, 0, -.023)],
                      [(0, 2, 1), (0, 3, 2), (1, 2, 4), (2, 3, 4)], "orchard_shoot" if rng.random() < .24 else "orchard_citrus", True)
            p.at()
    return p.build()


def shed():
    p = Part("orchards_shed")
    # The sliding door runs outside the south wall.
    for y in (-4.5, 4.5):
        for i in range(48):
            x = (i - 23.5) * .25
            if y > 0 or abs(x - 2) > 1.5:
                p.box((x, y, 1.58), (.244, .16, 3.16), "orchard_timber")
        for i in range(8):
            window(p, -5.25 + 1.5 * i, y - .1, 3.59, 1.5, .83, "window", 3)
        for z in (3.15, 4):
            p.box((0, y, z), (12.2, .25, .16), "wood")
        for x in (-5.94, .5, 3.5, 5.94):
            p.box((x, y, 1.57), (.16, .3, 3.14), "wood")
    p.box((1.15, -4.74, 3.1), (5.3, .12, .12), "steel")
    for i in range(8):
        p.box((-.95 + .19 * i, -4.74, 1.53), (.183, .11, 3), "orchard_enamel")
    for z in (.16, 1.5, 2.9):
        p.box((-.3, -4.83, z), (1.54, .1, .13), "orchard_timber")
    for s in SIDES:
        p.at()
        p.beam((-.96, -4.84, 1.5 + s * 1.35), (.41, -4.84, 1.5), .105, "orchard_timber")
        p.box((-.3 + .7 * s, -4.83, 1.54), (.11, .1, 3), "wood")
        x = 6 * s
        for i in range(36):
            y = (i - 17.5) * .25
            h = 5.5 - 1.5 * abs(y + 2) / (2.5 if y < -2 else 6.5)
            p.box((x, y, .62), (.16, .244, 1.24), "orchard_timber")
            p.box((x, y, (h + 2.9) / 2), (.16, .244, h - 2.9), "orchard_timber")
        for y in range(-3, 4, 3):
            p.at(x, y, rz=s * math.pi / 2)
            window(p, 0, -.13, 2.07, 3, 1.7, "window", 5)
        p.at()
        for z in (1.25, 2.9, 4):
            p.box((x, 0, z), (.27, 9.2, .14), "wood")
        run = 2.5 if s == -1 else 6.5
        length = math.hypot(run, 1.5) + .52
        p.at(0, -2, 5.5, rx=-s * math.atan(1.5 / run))
        p.box((0, s * length / 2, 0), (13, length, .15), "orchard_roof")
        for i in range(-13, 14):
            p.box((i * .5, s * length / 2, .1), (.056, length, .08), "rail")
    p.at()
    p.tube([(-6.55, -2, 5.55), (6.55, -2, 5.55)], .12, "zinc")
    for x in (-5.8, -3, 0, 3.6, 5.8):
        p.box((x, 0, 3.91), (.18, 9, .2), "wood")
        for s in SIDES:
            p.beam((x, s * 4.42, 3.9), (x, -2, 5.45), .16, "wood")
            p.beam((x, s * 4.42, 2.45), (x, s * 3, 3.91), .14, "wood")
    for x, y in ((3.6, -3.9), (0, .8), (3.6, 2)):
        p.tube([(x, y, 3.9), (x, y, 2.7)], .018, "steel", 6)
        p.tube([(x, y, 2.65), (x, y, 2.85)], [.32, .09], "brass")
        p.blob((x, y, 2.64), (.25, .25, .058), "lamp")
    return p.build()


def pier():
    p = Part("orchards_pier")
    for i in range(9):
        t, u = i / 9, (i + 1) / 9
        w = 4 + 10 * t**3
        p.box((0, 0, (i - 8.5) * .86), (w, w, .86), "concrete", (4 + 10 * u**3) / w)
    return p.build()


def wheel(p, x, y, z):
    for r, w, mat in ((.31, .22, "steel"), (.21, .32, "orchard_enamel"), (.11, .44, "brass"), (.067, .51, "zinc")):
        p.tube([(x - w / 2, y, z), (x + w / 2, y, z)], r, mat, 20)
    for s in SIDES:
        p.tube([(x + s * .06, y, z), (x + s * .1, y, z)], .35, "rail", 24)


def frame():
    p = Part("orchards_frame")
    for s in SIDES:
        p.at(s * 2, 0, .78, ry=-s * math.atan(1.5 / 4.9))
        p.box((0, 0, 2.55), (.58, .44, 5.1), "orchard_enamel")
        for d in SIDES:
            p.box((d * .29, 0, 2.55), (.07, .61, 5.1), "orchard_enamel")
        p.at()
        p.box((s * 2, 0, .83), (.84, .73, .12), "orchard_enamel")
        for dx in SIDES:
            for dy in SIDES:
                p.tube([(s * 2 + dx * .34, dy * .29, .85), (s * 2 + dx * .34, dy * .29, 1)], .055, "zinc", 6)
        wheel(p, s * .5, 0, 5.7)
    p.box((0, 0, 4.85), (1.65, .28, .3), "orchard_enamel")
    p.box((0, 0, 4.7), (1.65, .32, .065), "rail")
    return p.build()


def receiver():
    p = Part("orchards_receiver")
    p.box((0, .6, 2.1), (.68, .7, 3.3), "orchard_enamel", .7)
    p.box((0, .35, 3.7), (1.4, 1.06, .22), "orchard_enamel")
    for s in SIDES:
        wheel(p, s * .5, 0, 3.7)
        p.beam((0, .6, 2.6), (s * .5, 0, 3.68), .14, "steel")
    p.tube([(-.54, .6, 1.2), (.54, .6, 1.2)], .39, "steel")
    for s in SIDES:
        p.tube([(s * .54, .6, 1.2), (s * .61, .6, 1.2)], .45, "rail")
    return p.build()


def bin_model():
    p = Part("orchards_bin")
    bin_slats(p, 0)
    return p.build()


def bin_slats(p, base):
    rng = random.Random(32)
    for i in range(4):
        for s in SIDES:
            p.box((0, .38 * s, base + .115 + i * .19), (1.18, .045, .152), "orchard_pine")
            p.box((.575 * s, 0, base + .115 + i * .19), (.05, .74, .152), "orchard_pine")
    for s in SIDES:
        for d in SIDES:
            p.box((s * .53, d * .33, base + .4), (.085, .08, .8), "orchard_timber")
            for z in (.11, .68):
                p.tube([(s * .53, d * .399, base + z), (s * .53, d * .41, base + z)], .02, "steel", 6)
    p.box((0, 0, base + .046), (1.16, .76, .055), "wood")
    p.box((0, 0, base + .365), (1.03, .64, .59), "orange")
    for i in range(6):
        for j in range(4):
            p.blob(((i - 2.5) * .173, (j - 1.5) * .16, base + .73 + rng.uniform(-.03, .05)),
                   (.09, .09, .09), "orchard_fruit", rings=5, sides=8)


def carrier():
    p = Part("orchards_carrier")
    for s in SIDES:
        p.box((s * .5, 0, .04), (.09, .96, .12), "orchard_enamel")
        for d in SIDES:
            y = d * .38
            p.tube([(s * .5 - .08, y, .12), (s * .5 + .08, y, .12)], .12, "brass")
            p.beam((s * .5, y, 0), (s * .55, y, -1), .044, "steel")
    bin_slats(p, -1.76)
    return p.build()


MODELS = {
    "orchards-fan": fan,
    "orchards-shed": shed,
    "orchards-pier": pier,
    "orchards-frame": frame,
    "orchards-receiver": receiver,
    "orchards-carrier": carrier,
    "orchards-bin": bin_model,
    **{f"orchards-tree-{i}": partial(tree, i) for i in range(3)},
}
