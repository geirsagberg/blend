"""What stands on the First Deck: rope from the rope walk, the puppets of the lane, a bicycle and a laid table."""
import random
from math import cos, sin, tau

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


MODELS = {
    "cycle": cycle, "terrace-lunch": lunch,
    "rope-coil": lambda: rope_coil(5, .72), "rope-coil-low": lambda: rope_coil(3, .55), "rope-spool": rope_spool, "rope-loose": rope_loose,
    "marionette": lambda: marionette(None, None, 0), "marionette-red": lambda: marionette("coral", "indigo", 1), "marionette-blue": lambda: marionette("teal_cloth", "cream", 0),
}
