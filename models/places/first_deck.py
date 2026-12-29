"""What stands on the First Deck: rope from the rope walk, the puppets of the lane, a bicycle, a laid table, and what the theater hangs up and ties down."""
import random
from math import cos, sin, tau

import kit
from kit import Part, rounded_path
from mathutils import Vector
from train import lathe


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


def helix(turns, r, z=0.0, drop=0.0, steps=14, start=0.0, sway=0.0):
    """Turns of a rope around the middle, each a little unlike the last."""
    rng = random.Random(int(r * 1000) + int(z * 100))
    n = round(turns * steps)
    return [((r + rng.uniform(-sway, sway)) * cos(start + tau * i / steps), (r + rng.uniform(-sway, sway)) * sin(start + tau * i / steps), z + drop * i / n) for i in range(n + 1)]


def rope_coil(layers, wide):
    """A coil of thick rope on the floor, 72 cm from its middle to its edge, with its loose end over the side."""
    p = Part("rope_coil")
    thick = .055
    for k in range(layers):
        for j in range(3):
            r = wide - thick - (j * 1.9 + .5 * (k % 2)) * thick
            p.tube(helix(1, r, thick + k * thick * 1.75, .02, 18, k * 1.3 + j, .012), thick, "rope", 6, caps=False)
    top = thick + (layers - 1) * thick * 1.75
    p.tube(rounded_path([(wide * .5, .1, top + .05), (wide * .7, wide * .5, top + .07), (wide * 1.02, wide * .62, top * .6), (wide * 1.12, wide * .8, thick), (wide * 1.5, wide * 1.2, thick), (wide * 1.45, wide * 1.9, thick)], .2, 4), thick, "rope", 6)
    return p.build()


def rope_spool():
    """A wooden drum of thin rope, 1 m across and 78 cm high."""
    p = Part("rope_spool")
    for z in (.045, .735):
        p.tube([(0, 0, z - .04), (0, 0, z + .04)], .5, "stall_wood", 20)
        for x in (-.24, .24):
            p.box((x, 0, z + (.05 if z > .4 else -.02)), (.12, .84, .03), "wood")
    p.tube([(0, 0, .77), (0, 0, .8)], .07, "steel", 10)
    for k in range(9):
        p.tube(helix(1, .37 + .012 * (k % 2), .13 + k * .068, .02, 16, k, .006), .037, "rope", 5, caps=False)
    return p.build()


def rope_loose():
    """A rope that lies over the boards the way somebody dropped it, about 7 m along Y."""
    p = Part("rope_loose")
    rng = random.Random(5)
    path = [(.75 * sin(i * .62) + .35 * sin(i * 1.37), -3.4 + i * .27 + .3 * sin(i * .9), .035 + (.04 if i % 7 == 3 else 0)) for i in range(26)]
    path += [(path[-1][0] + .35 * sin(a), path[-1][1] + .35 - .35 * cos(a), .035 + a * .012) for a in [i * .5 + rng.uniform(0, .1) for i in range(1, 14)]]
    p.tube(rounded_path(path, .1, 2), .035, "rope", 5)
    return p.build()


def marionette(cloth, trousers, wave):
    """A puppet, 62 cm tall, that hangs from the cross above it. It faces -Y, and its feet are at z = 0."""
    p = Part("marionette")
    bone = "pine_board"
    joint = lambda at, r: p.blob(at, (r, r, r), bone, rings=5, sides=8)
    # Head with a nose, a neck, and a chest and hips turned on a lathe.
    p.blob((0, 0, .555), (.05, .054, .066), bone, rings=8, sides=12)
    p.tube([(0, -.05, .55), (0, -.075, .545)], [.013, .006], bone, 6)
    for s in (-1, 1):
        p.blob((s * .019, -.05, .568), (.007, .005, .008), "ink", rings=4, sides=6)
    p.tube([(0, 0, .47), (0, 0, .5)], .018, bone, 8)
    lathe(p, (0, 0, .3), (0, 0, 1), [(0, .03), (.01, .058), (.06, .052), (.13, .076), (.165, .06), (.175, .02)], cloth or bone, 14)
    lathe(p, (0, 0, .24), (0, 0, 1), [(0, .035), (.02, .062), (.055, .06), (.065, .03)], trousers or bone, 14)
    for s in (-1, 1):
        lift = wave if s > 0 else 0
        shoulder, elbow = (s * .088, 0, .45), (s * (.115 + .04 * lift), -.02 * lift, .35 + .05 * lift)
        wrist = (s * (.12 + .06 * lift), -.03 - .05 * lift, .25 + .28 * lift)
        p.tube([shoulder, elbow], [.022, .017], cloth or bone, 7)
        p.tube([elbow, wrist], [.016, .013], bone, 7)
        for at, r in ((shoulder, .024), (elbow, .018), (wrist, .02)):
            joint(at, r)
        hip, knee, heel = (s * .036, 0, .24), (s * .042, -.012, .135), (s * .044, 0, .03)
        p.tube([hip, knee], [.028, .02], trousers or bone, 7)
        p.tube([knee, heel], [.02, .015], trousers or bone, 7)
        joint(knee, .021)
        p.box((s * .044, -.022, .014), (.036, .078, .028), "wood")
        # The strings run to the ends of the cross.
        p.beam(wrist, (s * .13, -.02, 1.02), .004, "rope")
        p.beam((s * .045, 0, .57), (s * .045, 0, 1.02), .004, "rope")
    p.box((0, 0, 1.03), (.3, .022, .016), "wood")
    p.box((0, 0, 1.035), (.024, .2, .016), "wood")
    return p.build()


def sheet(p, across, down, spot, mat):
    """A cloth as a grid of `across` by `down` faces. `spot` gives the place of a point from its share of the way across and down."""
    verts = [spot(i / across, j / down) for j in range(down + 1) for i in range(across + 1)]
    row = across + 1
    p.add(verts, [(j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i) for j in range(down) for i in range(across)], mat, True)


def curtain():
    """Half of the house curtain, 13.3 m tall. It hangs from x = 0 to 4.6 and is tied back to the leg at x = 0."""
    p = Part("curtain")
    high, tie, folds = 13.3, 4.3, 11

    def spot(u, v):
        z = high * (1 - v)
        if z > tie:
            t = (z - tie) / (high - tie)
            left, wide, deep = .12 * (1 - t), .75 + 3.85 * t ** 1.7, .1 + .09 * t
        else:
            t = 1 - z / tie
            left, wide, deep = .12 - .1 * t, .75 + .75 * t ** .6, .1 + .1 * t
        # The folds lie closer where the rope pulls them together, and no two are as deep.
        a = tau * (folds * u + .35 * sin(3 * u + 2.2 * v))
        y = deep * (sin(a) * (.75 + .4 * sin(u * 17)) + .3 * sin(2.3 * a + 5 * v)) + .1 * sin(3 * v + 4 * u) * (1 - v)
        sag = .5 * sin(u * tau / 2) * max(0, (z - tie) / (high - tie)) * (1 - z / high) * 2
        return (left + wide * u, y, max(.015 + .03 * (1 + sin(a * .5)), z - sag))

    sheet(p, folds * 10, 34, spot, "house_curtain")
    ring = [(.5 + .47 * cos(a), .19 * sin(a), tie + .1 * cos(a)) for a in (i * tau / 20 for i in range(21))]
    for dz in (-.05, .05):
        p.tube([(x, y, z + dz) for x, y, z in ring], .035, "rope", 6)
    p.tube([(.1, 0, tie + .05), (-.35, 0, tie + .3)], .03, "rope", 6)
    p.tube([(.6, -.22, tie - .05), (.63, -.27, tie - .5), (.61, -.26, tie - .85)], [.03, .035, .03], "rope", 6)
    p.tube([(.61, -.26, tie - .85), (.61, -.26, tie - .92), (.61, -.26, tie - 1.3)], [.03, .075, .1], "rope", 8)
    for i in range(12):
        x = 4.6 * (i + .5) / 12
        p.tube([(x, .06 * cos(a), high + .03 + .06 * sin(a)) for a in (k * tau / 8 for k in range(9))], .01, "iron", 4)
    return p.build()


def valance():
    """One swag of the valance over the house curtain, 4.1 m wide, with a tail at its right end. It hangs from z = 0 and faces -Y."""
    p = Part("valance")

    def swag(u, v):
        bow = sin(u * tau / 2)
        fold = sin(v * tau * 4.5)
        return (4.1 * (u - .5), -.08 - .16 * bow * sin(v * tau / 2) - .055 * fold * bow, -v * (.7 + 1.15 * bow ** .8) - .05 * bow * cos(v * tau * 4.5))

    def tail(u, v):
        return (2.05 + .5 * (u - .5) * (1 + .35 * v), -.2 - .07 * sin(u * tau * 3), -v * (1.75 + .3 * sin(u * tau / 2)))

    sheet(p, 24, 36, swag, "house_curtain")
    sheet(p, 24, 8, tail, "house_curtain")
    p.box((0, 0, .03), (4.1, .1, .14), "stall_wood")
    return p.build()


def drop(paint):
    """A painted drop rolled up under its batten, 15 m along X. The batten is at z = 0. The canvas shows its bare back, and the paint where the last turn starts."""
    p = Part("drop")
    rng = random.Random(9)
    sheet(p, 30, 2, lambda u, v: (15 * (u - .5), .02 * sin(u * 40), -.04 - .3 * v), paint)
    path = [(15 * (i / 24 - .5), .015 * sin(i * 1.7), -.48 + .02 * sin(i * .9)) for i in range(25)]
    p.tube(path, [.23 + rng.uniform(-.012, .012) for _ in path], "linen", 14)
    for s in (-1, 1):
        # The end shows the turns of the roll, around a pole.
        for r, mat in ((.2, paint), (.15, "linen"), (.1, paint)):
            p.tube([(s * 7.5, 0, -.48), (s * (7.51 + (.2 - r) * .1), 0, -.48)], r, mat, 12)
        p.tube([(s * 7.4, 0, -.48), (s * 7.75, 0, -.48)], .045, "stall_wood", 8)
    for i in range(7):
        x = -6.6 + 2.2 * i
        p.tube([(x, .25 * cos(a), -.48 + .25 * sin(a)) for a in (k * tau / 14 for k in range(15))], .016, "rope", 5)
        p.tube([(x, -.02, .06), (x, -.05, -.24)], .016, "rope", 5)
    return p.build()


def stage_lamp():
    """A stage lantern under its batten, which is at z = 0. It shines along +Y and down."""
    p = Part("stage_lamp")
    p.box((0, 0, -.03), (.07, .14, .15), "iron")
    p.tube([(0, 0, -.08), (0, 0, -.17)], .018, "iron", 6)
    for s in (-1, 1):
        p.box((s * .19, 0, -.31), (.012, .05, .3), "iron")
    p.box((0, 0, -.165), (.39, .05, .012), "iron")
    p.at(0, 0, -.42, rx=-.75)
    lathe(p, (0, -.22, 0), (0, 1, 0), [(0, .02), (.0, .12), (.05, .165), (.36, .17), (.37, .2), (.41, .2), (.41, .16), (.38, .15)], "iron", 14)
    p.tube([(0, .15, 0), (0, .165, 0)], .152, "glass", 14)
    for z in (.03, .09):
        p.box((0, -.17, .17 + z * .4), (.16, .1, .02), "iron")
    for s in (-1, 1):
        p.box((s * .225, .29, 0), (.012, .2, .3), "iron")
        p.box((0, .29, s * .225), (.3, .2, .012), "iron")
    return p.build()


def sandbag():
    """A sandbag that weighs a line, 85 cm tall to its ring. It stands on z = 0."""
    p = Part("sandbag")
    rings = [(0, .12), (.02, .2), (.12, .245), (.3, .235), (.45, .185), (.56, .1), (.61, .055), (.66, .075), (.73, .12), (.74, .1), (.66, .03)]
    sides = 32
    verts = []
    for k, (z, r) in enumerate(rings):
        for j in range(sides):
            a = j * tau / sides
            pleat = 1 + (.13 * sin(a * 7 + 1) if k > 3 else .035 * sin(a * 3 + k))
            verts.append((r * pleat * cos(a), r * pleat * sin(a) * .92, z))
    p.add(verts, [(k * sides + j, k * sides + (j + 1) % sides, (k + 1) * sides + (j + 1) % sides, (k + 1) * sides + j) for k in range(len(rings) - 1) for j in range(sides)], "house_curtain", True)
    for z in (.595, .625):
        p.tube([(.068 * cos(a), .064 * sin(a), z) for a in (i * tau / 12 for i in range(13))], .014, "rope", 5)
    p.tube([(0, 0, .6), (0, 0, .77)], .014, "rope", 5)
    p.tube([(.045 * cos(a), 0, .81 + .045 * sin(a)) for a in (i * tau / 12 for i in range(13))], .01, "iron", 5)
    return p.build()


def pin():
    """A belaying pin in the pin rail, with the spare rope of its line hung over it. The top of the rail is at z = 0, and the rope hangs on the side of -Y."""
    p = Part("pin")
    lathe(p, (0, 0, -.2), (0, 0, 1), [(0, .012), (0, .017), (.2, .017), (.21, .024), (.3, .021), (.38, .026), (.4, .012)], "stall_wood", 8)
    for k in range(5):
        wide, high = .1 + .014 * k, .27 + .035 * ((k * 3) % 4)
        p.tube([((wide + .02 * sin(k)) * sin(a), -.075 - .022 * k - .02 * cos(a), .07 - high + high * cos(a)) for a in (i * tau / 16 for i in range(17))], .014, "rope", 5)
    return p.build()


def gusset():
    """A plate where two bars of the fly tower meet, 40 cm square, with its rivets. It faces -Y."""
    p = Part("gusset")
    p.box((0, -.008, 0), (.4, .016, .4), "deck_steel")
    for x in (-.14, 0, .14):
        for z in (-.14, 0, .14):
            if x or z:
                lathe(p, (x, -.014, z), (0, -1, 0), [(0, .023), (.009, .019), (.014, .008)], "close_deck_steel", 7)
    return p.build()


def handrail():
    """A brass handrail of an aisle. It starts at the origin and goes 2 m along +Y, down two rows of 43 cm each."""
    p = Part("handrail")
    fall = 6 / 7
    p.tube(rounded_path([(0, 0, 0), (0, 0, .92), (0, .2, .92), (0, 2, .92 - fall), (0, 2, -fall)], .11, 5), .024, "brass", 10)
    p.tube([(0, 1, -fall / 2), (0, 1, .92 - fall * .8 / 1.8)], .02, "brass", 8)
    for y, z in ((0, 0), (1, -fall / 2), (2, -fall)):
        lathe(p, (0, y, z), (0, 0, 1), [(0, .06), (.012, .06), (.02, .035), (.05, .027)], "brass", 12)
    return p.build()


def footlight():
    """A tin hood on the edge of the stage, 34 cm wide, open toward +Y."""
    p = Part("footlight")
    arc = [(-.02 - .15 * cos(a), .01 + .15 * sin(a)) for a in (i * tau / 32 for i in range(0, 15))]
    for grow, flip in ((0, False), (.008, True)):
        verts = [(x, y * (1 + grow * 6), z * (1 + grow * 6)) for x in (-.17, .17) for y, z in arc]
        n = len(arc)
        p.add(verts, [(i, i + 1, n + i + 1, n + i)[:: -1 if flip else 1] for i in range(n - 1)], "zinc", True)
    for s in (-1, 1):
        p.add([(s * .17, -.02, .01)] + [(s * .17, y, z) for y, z in arc], [(0, i, i + 1) for i in range(1, len(arc))], "zinc")
    p.blob((0, -.04, .07), (.04, .04, .05), "glass", rings=6, sides=8)
    p.box((0, -.02, .01), (.36, .2, .02), "stall_wood")
    return p.build()


kit.PALETTE |= {"house_curtain": "#c4a67d", "deck_steel": "#5a544c", "close_deck_steel": "#5a544c"}

MODELS = {
    "cycle": cycle, "terrace-lunch": lunch,
    "rope-coil": lambda: rope_coil(5, .72), "rope-coil-low": lambda: rope_coil(3, .55), "rope-spool": rope_spool, "rope-loose": rope_loose,
    "marionette": lambda: marionette(None, None, 0), "marionette-red": lambda: marionette("coral", "indigo", 1), "marionette-blue": lambda: marionette("teal_cloth", "cream", 0),
    "first-deck-curtain": curtain, "first-deck-valance": valance, "first-deck-drop-sea": lambda: drop("teal_cloth"), "first-deck-drop-dusk": lambda: drop("coral"),
    "first-deck-lamp": stage_lamp, "first-deck-footlight": footlight, "first-deck-sandbag": sandbag, "first-deck-pin": pin, "first-deck-gusset": gusset, "first-deck-handrail": handrail,
}
