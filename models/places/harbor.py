"""The harbor: a coaster on timber cradles, the fruit house at the end of the orchard line, and the quay between them.

Everything here is written in the game's own axes: x to the right, y up and z towards the city. Apart from the ship, the models
stand where they belong, so their numbers are places on the map. The solid parts are in `game/places/harbor/harbor.ts` and have to match.
"""

import math
import random

from kit import PALETTE, Part, rounded_path
from mathutils import Matrix, Vector, noise

TAU = 2 * math.pi
PALETTE |= {
    "red_lead": "#ce4224", "hull": "#96392a", "belly": "#4a4a42", "cream_paint": "#c9b893", "buff": "#c08a3a", "soot": "#26231f", "harbor_iron": "#6b4a38",
    "harbor_green": "#33594a", "harbor_timber": "#7d6047", "plank": "#7a5a42", "ship_deck": "#7a5a42", "pine_board": "#96683f", "harbor_slate": "#4c505a", "wet_flag": "#77716c",
    "sett": "#6d6865", "setts_far": "#66615e", "granite": "#8b8173", "harbor_seam": "#3a3a20", "weed": "#5c5c22", "wrack": "#4a4320", "citrus_leaf": "#6f7a2c",
    "blossom_white": "#cfd0cc", "milk_glass": "#c98a4a", "dark_stone": "#4b4742",
    "gravel": "#8a7f6c", "linen": "#b8ad98", "canvas_slate": "#2c3f4a", "canvas_ochre": "#9c712c",
}
PALETTE |= {"rope_worn": "#9a948a", "harbor_brick": "#765545", "granite_dark": "#645c4e", "granite_moss": "#6b6a3c", "sett_dark": "#605950", "wet_flag_dark": "#6a6258"}
# From the game's axes to Blender's.
SWAP = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


class Piece(Part):
    """A `Part` in the game's axes."""

    def __init__(self, name):
        super().__init__(name)
        self.at()

    def at(self, x=0, y=0, z=0, turn=0, tip=0, roll=0):
        self.matrix = SWAP @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Y") @ Matrix.Rotation(tip, 4, "X") @ Matrix.Rotation(roll, 4, "Z")
        return self

    def slab(self, x, top, z, wide, high, deep, mat):
        """A box given by its top, like `boxAt` in the game."""
        return self.box((x, top - high / 2, z), (wide, high, deep), mat)

    def bar(self, a, b, wide, high, mat, up=(0, 1, 0)):
        """A squared timber or a flat bar from `a` to `b`."""
        a, b = Vector(a), Vector(b)
        along = (b - a).normalized()
        side = along.cross(Vector(up))
        side = (side if side.length > 1e-3 else along.cross(Vector((0, 0, 1)))).normalized()
        top = side.cross(along).normalized()
        verts = [end + side * s * wide / 2 + top * t * high / 2 for end in (a, b) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        return self.add(verts, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mat)

    def rod(self, a, b, radius, mat, sides=7):
        return self.tube([a, b], radius, mat, sides, caps=False)

    def rivet(self, at, out, size, mat):
        """A low cone with its base on the plate."""
        at, out = Vector(at), Vector(out).normalized()
        u = out.cross(Vector((0.31, 0.9, 0.2))).normalized()
        v = out.cross(u)
        ring = [at + (u * math.cos(TAU * i / 5) + v * math.sin(TAU * i / 5)) * size for i in range(5)]
        return self.add([*ring, at + out * size * 0.75], [(i, (i + 1) % 5, 5) for i in range(5)], mat, True)

    def stone(self, center, size, mat, rng, wear=0.035, tilt=0.0):
        """A dressed stone whose edges have worn round."""
        c = Vector(center)
        x, y, z = (s / 2 for s in size)
        w = min(wear, 0.4 * min(x, y, z) * 2)
        tx, tz = rng.uniform(-tilt, tilt), rng.uniform(-tilt, tilt)
        verts = []
        for sy, k in ((-1, 0), (1 - 2 * w / (2 * y), 0), (1, w)):
            for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                j = rng.uniform(0, w * 0.7)
                px, pz = sx * (x - k - j), sz * (z - k - rng.uniform(0, w * 0.7))
                verts.append(c + Vector((px, sy * y + px * tx + pz * tz, pz)))
        faces = [(11, 10, 9, 8)]
        for r in (0, 4):
            faces += [(r + i, r + 4 + i, r + 4 + (i + 1) % 4, r + (i + 1) % 4) for i in range(4)]
        return self.add(verts, faces, mat)

    def build(self):
        """Only leaves are drawn with the coordinates of their pictures, so other models leave them out."""
        made = super().build()
        if not {"weed", "citrus_leaf", "solar"} & set(self.mats):
            made.data.uv_layers.remove(made.data.uv_layers[0])
        return made


def flat_ring(part, center, axis, inner, outer, thick, mat, sides=24):
    """A flat iron ring, as around a hawse pipe."""
    c, axis = Vector(center), Vector(axis).normalized()
    u = axis.cross(Vector((0, 1, 0))).normalized()
    v = axis.cross(u)
    verts = []
    for r, h in ((inner, 0), (inner, thick), (outer, thick), (outer, 0)):
        verts += [c + axis * h + (u * math.cos(TAU * i / sides) + v * math.sin(TAU * i / sides)) * r for i in range(sides)]
    faces = [(k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i) for k in range(3) for i in range(sides)]
    part.add(verts, faces, mat, True)


def railing(part, line, rails, height, every, mat, radius=0.035, post=0.045, knobs=False, closed=False):
    """Posts with round rails that follow a line on the deck."""
    line = [Vector(p) for p in line]
    lengths = [0]
    for a, b in zip(line, line[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    count = max(1, round(lengths[-1] / every))

    def along(d):
        i = max(j for j in range(len(line) - 1) if lengths[j] <= d + 1e-6)
        return line[i].lerp(line[i + 1], (d - lengths[i]) / max(1e-6, lengths[i + 1] - lengths[i]))

    for h in rails:
        part.tube([p + Vector((0, h * height, 0)) for p in line], radius * (1.25 if h == 1 else 0.85), mat, 8, caps=True)
    for i in range(count + 1):
        p = along(lengths[-1] * i / count)
        part.tube([p, p + Vector((0, height, 0))], post, mat, 7)
        part.tube([p, p + Vector((0, 0.07, 0))], post * 2.1, mat, 8, smooth=False)
        if knobs:
            for h in rails:
                part.blob(p + Vector((0, h * height, 0)), (post * 1.55,) * 3, mat, rings=5, sides=8)


# ---------------------------------------------------------------- the ship
# The ship lies in a frame of its own: the bow points along +x, z = 0 is the keel line, and y is the height in the game.
HALF, KEEL, DECK, FORE = 35.0, -20.4, -4.8, 23.4
WATERLINE = -12.4


def sheer(x):
    """The top of the plating. The forecastle stands higher than the main deck and rises towards the bow."""
    if x > FORE:
        return -1.5 + 0.85 * ((x - FORE) / (HALF - FORE)) ** 1.6
    return DECK + 0.12 + (0.5 * ((-x - 24) / 11) ** 2 if x < -24 else 0)


def skin(u, y):
    """A point on the starboard plating: `u` runs from the stem to the stern, and `y` is the height."""
    v = max(0.0, min(1.0, (y - KEEL) / 19.5))
    # The stem rakes forward and curves in under the waterline. The stern hangs over like a counter.
    stem = HALF - 9.4 * (1 - min(1, v / 0.62)) ** 1.75 - 3.6 * max(0, 1 - v)
    stern = -HALF + 8.5 * max(0, 1 - v / 0.72) ** 1.2 + 0.6 * (1 - v)
    x = stem + (stern - stem) * u
    bilge = (1 - (1 - min(1, v / 0.36)) ** 2.5) ** (1 / 2.5) if v < 0.36 else 1
    wide = 7.75 * bilge * (0.965 + 0.035 * min(1, v / 0.6))
    # Full at the deck and fine at the foot, which gives the bow its flare.
    entry = 0.46 - 0.2 * v**0.8
    ahead = min(1, u / entry)
    plan = (1 - (1 - ahead) ** (1.75 + 0.5 * v)) ** (1.12 - 0.42 * v)
    run = 0.3 - 0.12 * v
    behind = min(1, (1 - u) / run)
    plan *= (1 - (1 - behind) ** 2.4) ** (0.95 - 0.5 * v)
    return Vector((x, y, wide * plan))


def outward(u, y):
    a, b = skin(min(1, u + 0.004), y) - skin(max(0, u - 0.004), y), skin(u, y + 0.1) - skin(u, y - 0.1)
    n = b.cross(a)
    return (n if n.z > 0 else -n).normalized()


def weed():
    """What grows on the ship along its waterline: weed, thickest towards the bow, with white barnacles above it."""
    part = Piece("harbor_weed")
    rng = random.Random(71)
    rise = lambda u: 1.35 * max(0, 1 - u / 0.42) ** 1.8
    us = [i / 90 for i in range(91)]
    for side in (1, -1):
        point = lambda u, y: Vector((1, 1, side)) * skin(u, y)
        edge = [(u, WATERLINE + 0.2 + 0.35 * rise(u)) for u in us]
        for (u0, y0), (u1, y1) in zip(edge, edge[1:]):
            length = (skin(u1, y1) - skin(u0, y0)).length
            for _ in range(int(length * (26 if side > 0 else 5))):
                t = rng.random()
                u = u0 + (u1 - u0) * t
                y = y0 + (y1 - y0) * t + rng.uniform(-0.62, 0.3) - 0.25 * noise.noise(Vector((u * 60, 0, side)))
                n = Vector((1, 1, side)) * outward(u, y)
                along = n.cross(Vector((0, 1, 0))).normalized()
                hang = (Vector((0, -1, 0)) + n * rng.uniform(0.05, 0.5) + along * rng.uniform(-0.5, 0.5)).normalized()
                wide = hang.cross(n).normalized() * rng.uniform(0.18, 0.36)
                c = point(u, y) + n * rng.uniform(0.03, 0.2)
                drop = hang * rng.uniform(0.3, 0.62)
                part.add([c - wide - drop * 0.4, c + wide - drop * 0.4, c + wide + drop, c - wide + drop], [(0, 1, 2, 3)], "weed", False, [(0, 0), (1, 0), (1, 1), (0, 1)])
            for _ in range(int(length * (16 if side > 0 else 0))):
                t = rng.random()
                u = u0 + (u1 - u0) * t
                y = y0 + (y1 - y0) * t + 0.12 + abs(rng.gauss(0, 0.26))
                n = Vector((1, 1, side)) * outward(u, y)
                part.rivet(point(u, y) + n * 0.01, n, rng.uniform(0.035, 0.07), "blossom_white")
    return part.build()


def repairs(part, start, end):
    # A plate out on the quay side. Floor beams carry the stage from the frames.
    left, right = skin(end, -9).x, skin(start, -9).x
    mid = (left + right) / 2
    for x in (left, right):
        part.rod((x, -10.4, 9.56), (x, -4.65, 7.49), .03, "rope")
    part.box((mid, -9, 6.6), (right - left + 2, 4, .12), "ink")
    for i in range(7):
        x = left + (right - left) * i / 6
        part.box((x, -9, 7.15), (.1, 3, .92), "harbor_iron")
        part.box((x, -9, 7.63), (.23, 3, .08), "hull")
        if i % 2 == 0:
            part.box((x, -10.38, 8.3), (.14, .18, 2.85), "harbor_iron")
            part.bar((x, -11.8, 7.55), (x, -10.42, 9.55), .1, .12, "harbor_iron")
            part.rod((x, -10.4, 9.56), (x, -9.15, 9.56), .045, "harbor_iron")
    for i in range(6):
        part.box((mid, -10.23, 7.98 + i * .28), (right - left + .7 - .04 * i, .11, .265), "pine_board")
    for y in (-9.22, -9.7):
        part.rod((left, y, 9.56), (right, y, 9.56), .035, "rope")
    x = left + .6
    part.tube([(x, -10.18, 8.75), (x, -9.61, 8.75)], [.24, .35], "soot", 12)
    for i in range(9):
        a = TAU * i / 9
        part.blob((x + .21 * math.sin(a), -9.59, 8.75 + .21 * math.cos(a)), (.12, .085, .1), "amber", rings=3, sides=5)
    part.box((right + 1.7, -9, 7.79), (3.36, 2.15, .06), "red_lead")
    for i in range(12):
        for y in (-9.96, -8.04):
            part.rivet((right + .18 + .28 * i, y, 7.82), (0, 0, 1), .044, "soot")
    # Scupper mouths and tapered rust trails.
    for x in (-13, -6, 5, 10):
        part.box((x, -5.2, 7.78), (.54, .22, .13), "soot")
        for i, drop in enumerate((1.3, 2.14, .83)):
            a = x - .2 + .15 * i
            part.add([(a, -5.3, 7.81), (a + .06, -5.3 - drop, 7.8), (a + .13, -5.3, 7.81)], [(0, 1, 2)], "harbor_iron")
    for side in (-1, 1):
        for u in (.13, .89):
            for i in range(21):
                y = -17 + .36 * i
                a = skin(u, y) + outward(u, y) * .064
                b = skin(u + (.009 if i % 5 == 0 else .005), y) + outward(u, y) * .064
                a.z *= side
                b.z *= side
                part.bar(a, b, .042, .085, "cream_paint")
        for x in range(-14, 15, 4):
            part.box((x, -15.92, side * 7.45), (.65, .19, .32), "zinc")
    # Tail shaft, pitched blades and the stock under the counter.
    part.tube([(-26, -18.4, 0), (-30.8, -18.4, 0)], .29, "belly", 12)
    part.tube([(-30, -18.4, 0), (-31, -18.4, 0)], [.53, .32], "buff", 14)
    # The blade broadens as it sweeps aft, with less pitch at the tip.
    blade = []
    for r, chord, sweep in ((.24, .18, 0), (.68, .28, .02), (1.23, .51, .13), (1.62, .47, .29), (1.84, .29, .37), (1.92, .02, .4)):
        pitch = math.atan(.79 / r)
        for j in range(10):
            u, v = chord * math.cos(j * TAU / 10), .056 * math.sin(j * TAU / 10)
            blade.append((u * math.sin(pitch) + v * math.cos(pitch), r, sweep + u * math.cos(pitch) - v * math.sin(pitch)))
    faces = [(k, k + 10, k + 10 + d, k + d) for k in range(len(blade) - 10) for d in [1 if k % 10 < 9 else -9]]
    for i in range(4):
        part.at(-30.45, -18.4, 0, tip=i * TAU / 4 + .21)
        part.add(blade, faces, "buff", True)
    part.at()
    part.rod((-32, -20, 0), (-32, -10, 0), .23, "harbor_iron")
    part.box((-33, -17.59, 0), (2.19, 4.84, .24), "belly")
    for y in (-19.5, -18, -16):
        part.box((-33, y, 0), (2.38, .15, .4), "harbor_iron")


def ship():
    """A coaster 70 m long and 16 m wide, hauled out for repair."""
    part = Piece("harbor_ship")
    rng = random.Random(70)
    # Stations stand closer together at the ends, where the plating bends.
    us = [0.5 - 0.5 * math.copysign(abs(math.cos(math.pi * i / 72)) ** 0.82, math.cos(math.pi * i / 72)) for i in range(73)]
    x_at = lambda u: skin(u, DECK).x
    # Plating of the forecastle ends at its break, so one station stands exactly there.
    near = min(range(len(us)), key=lambda i: abs(x_at(us[i]) - FORE))
    low, high = 0.0, 1.0
    for _ in range(40):
        middle = (low + high) / 2
        low, high = (middle, high) if x_at(middle) > FORE else (low, middle)
    us[near] = low
    first, last = 34, 38  # stations on either side of the missing plate
    below = [KEEL + (WATERLINE - KEEL) * t for t in (0, 0.012, 0.04, 0.085, 0.15, 0.24, 0.35, 0.48, 0.62, 0.8, 1)]
    for side in (1, -1):
        flip = lambda f: f if side > 0 else f[::-1]
        point = lambda u, y: Vector((1, 1, side)) * skin(u, y)
        # A little unevenness, as in plates that have been beaten straight again.
        dent = lambda p: p + Vector((0, 0, side * 0.05 * noise.noise(Vector((p.x * 0.55, p.y * 0.8, side * 3.0)))))

        def shell(rows_at, mat):
            rows = len(rows_at(us[0]))
            verts = [dent(point(u, y)) if 0 < u < 1 else point(u, y) for u in us for y in rows_at(u)]
            faces = [flip((i * rows + j, i * rows + j + 1, (i + 1) * rows + j + 1, (i + 1) * rows + j)) for i in range(len(us) - 1) for j in range(rows - 1)
                     if not (side == 1 and mat == "hull" and first <= i < last and j == 1)]
            part.add(verts, faces, mat, True)

        shell(lambda u: below, "belly")
        shell(lambda u: [WATERLINE, -10.1, -7.6, -6.2, DECK + .12], "hull")
        # The forecastle, whose foot is the top of the plating amidships.
        fore = [u for u in us if x_at(u) >= FORE - 1e-3]
        rows = 5
        verts = [point(u, DECK + 0.12 + (sheer(x_at(u)) - DECK - 0.12) * j / (rows - 1)) for u in fore for j in range(rows)]
        part.add(verts, [flip((i * rows + j, i * rows + j + 1, (i + 1) * rows + j + 1, (i + 1) * rows + j)) for i in range(len(fore) - 1) for j in range(rows - 1)], "hull", True)

        # Seams: each strake laps over the one below, with a row of rivets on both sides of the lap.
        def seam(ys, mat, radius, every=0.42):
            line = [(u, ys(u)) for u in us]
            part.tube([point(u, y) + Vector((1, 1, side)) * outward(u, y) * radius * 0.25 for u, y in line], radius, mat, 6, caps=False)
            if side < 0:
                return
            far = 0.0
            for (u0, y0), (u1, y1) in zip(line, line[1:]):
                a, b = skin(u0, y0), skin(u1, y1)
                length = (b - a).length
                while far < length:
                    t = far / length
                    u, y = u0 + (u1 - u0) * t, y0 + (y1 - y0) * t
                    for off in (-0.17, 0.17):
                        part.rivet(point(u, y + off), Vector((1, 1, side)) * outward(u, y + off), 0.034, mat)
                    far += every
                far -= length

        rise = lambda u: 1.35 * max(0, 1 - u / 0.42) ** 1.8
        seam(lambda u: DECK - 0.55 + rise(u), "hull", 0.11, every=0.36)
        seam(lambda u: -7.6 + rise(u) * 0.8, "hull", 0.055)
        seam(lambda u: -10.1 + rise(u) * 0.75, "hull", 0.045)
        seam(lambda u: -15.4 + rise(u) * 0.9, "belly", 0.07)
        seam(lambda u: -18.1 + rise(u) * 0.8, "belly", 0.045, every=0.6)
        # The rounded rail along the top of the plating.
        part.tube([point(u, sheer(x_at(u))) for u in fore], 0.1, "hull", 8)
        part.tube([point(u, DECK + 0.12) for u in us if x_at(u) <= FORE + 1e-3], 0.09, "hull", 8, caps=False)
        # Butts: upright laps between plates, staggered from strake to strake.
        for k, (y0, y1, mat) in enumerate(((DECK - 0.4, -1.7, "hull"), (-7.5, DECK - 0.6, "hull"), (-10.0, -7.7, "hull"), (WATERLINE + 0.4, -10.2, "hull"), (-15.3, WATERLINE - 0.7, "belly"), (-18.0, -15.5, "belly"))):
            u = 0.035 + k * 0.021
            while u < 0.97:
                lift = rise(u)
                a, b = y0 + lift, min(y1 + lift, sheer(x_at(u)) - 0.1)
                if b - a > 0.6 and not (side == 1 and k == 2 and us[first] < u < us[last]):
                    points = [point(u, a + (b - a) * j / 5) + Vector((1, 1, side)) * outward(u, a + (b - a) * j / 5) * 0.006 for j in range(6)]
                    part.tube(points, 0.022, mat, 4, caps=False)
                    if side > 0 and u < 0.55:
                        for j in range(int((b - a) / 0.4)):
                            y = a + 0.2 + j * 0.4
                            for du in (-0.0022, 0.0022):
                                part.rivet(point(u + du, y), Vector((1, 1, side)) * outward(u, y), 0.032, mat)
                u += rng.uniform(0.058, 0.074)
    # The stem bar and the keel.
    part.tube([skin(0, KEEL + (sheer(HALF) - KEEL) * i / 24) for i in range(25)], 0.13, "hull", 8)
    part.slab(-1, KEEL + 0.1, 0, 47, 0.5, 0.5, "belly")

    # Decks of worn planks, laid along the ship.
    def deck(y, from_x, to_x, inset):
        count = 24
        xs = [from_x + (to_x - from_x) * i / count for i in range(count + 1)]

        def width(x):
            low, high = 0.0, 1.0
            for _ in range(30):
                middle = (low + high) / 2
                low, high = (middle, high) if skin(middle, y).x > x else (low, middle)
            return max(0.02, skin(low, y).z - inset)

        for a, b in zip(xs, xs[1:]):
            wa, wb = width(a), width(b)
            part.add([(a, y, -wa), (b, y, -wb), (b, y, wb), (a, y, wa)], [(3, 2, 1, 0)], "ship_deck")
        return width

    deck(DECK, -34.6, FORE, 0.05)
    deck(FORE_DECK, FORE, 34.7, 0.05)
    # The break of the forecastle: a bulkhead with a door and a ladder.
    broad = 7.2
    part.box((FORE + 0.06, (DECK + FORE_DECK) / 2, 0), (0.12, FORE_DECK - DECK, broad * 2 - 0.3), "cream_paint")
    part.box((FORE - 0.02, DECK + 1.0, -2.6), (0.1, 1.95, 0.85), "harbor_green")
    part.box((FORE, FORE_DECK, 0), (0.24, 0.14, broad * 2), "hull")
    for z in (-0.25, 0.25):
        part.bar((FORE - 0.75, DECK, 3.4 + z), (FORE - 0.05, FORE_DECK, 3.4 + z), 0.06, 0.14, "harbor_iron")
    for i in range(7):
        t = (i + 0.5) / 7
        part.slab(FORE - 0.75 + 0.7 * t, DECK + (FORE_DECK - DECK) * t, 3.4, 0.2, 0.04, 0.5, "harbor_iron")
    # Hawse pipes, with their anchors hauled in on the far side only.
    for side in (1, -1):
        u, y = 0.098, -3.9
        n = Vector((1, 1, side)) * outward(u, y)
        p = Vector((1, 1, side)) * skin(u, y)
        part.tube([p - n * 0.25, p + n * 0.16], [0.62, 0.62], "harbor_iron", 24, smooth=False)
        part.tube([p + n * 0.14, p + n * 0.165], 0.56, "ink", 24, smooth=False)
        flat_ring(part, p + n * 0.02, n, 0.52, 0.84, 0.2, "harbor_iron", 28)
        part.tube([p + n * 0.2 + (n.cross(Vector((0, 1, 0))).normalized() * math.cos(a) + n.cross(n.cross(Vector((0, 1, 0)))).normalized() * math.sin(a)) * 0.68 for a in [TAU * i / 28 for i in range(29)]], 0.14, "harbor_iron", 8, caps=False)
        for i in range(10):
            a = TAU * i / 10
            r = n.cross(Vector((0, 1, 0))).normalized() * math.cos(a) + n.cross(n.cross(Vector((0, 1, 0)))).normalized() * math.sin(a)
            part.rivet(p + n * 0.05 + r * 0.92, n, 0.045, "harbor_iron")

    # Rails. The gate on the quay side is where the ramp comes aboard.
    gate = (18.9, 23.2)
    def edge_line(side, x0, x1, step=1.2, inset=0.22, raised=0.0):
        n = max(1, round(abs(x1 - x0) / step))
        out = []
        for i in range(n + 1):
            x = x0 + (x1 - x0) * i / n
            low, high = 0.0, 1.0
            y = FORE_DECK if x > FORE + 0.01 else DECK
            for _ in range(30):
                middle = (low + high) / 2
                low, high = (middle, high) if skin(middle, y).x > x else (low, middle)
            out.append((x, y + raised, side * max(0.02, skin(low, y).z - inset)))
        return out

    def top_line(side):
        return [(x, sheer(x), z) for x, _, z in edge_line(side, FORE + 0.15, 34.5, 0.7, 0.1)]

    bow = [*top_line(1), (34.93, sheer(35), 0), *top_line(-1)[::-1]]
    railing(part, bow, (0.5, 1), 0.95, 2.0, "harbor_iron", 0.052, 0.058, knobs=True)
    for side, x0, x1 in ((1, -20.2, gate[0]), (-1, -31.5, FORE), (1, -31.5, -24.2)):
        railing(part, edge_line(side, x0, x1, raised=0.1), (0.36, 0.68, 1), 1.1, 2.1, "harbor_iron", 0.052, 0.06)
    for x in gate:
        part.slab(x, DECK + 1.35, 7.5, 0.28, 1.45, 0.24, "hull")
        for k in range(5):
            part.rivet((x, DECK + 0.1 + k * 0.28, 7.63), (0, 0, 1), 0.05, "harbor_iron")
    # A plate closes the corner between the gate and the forecastle, as on the painted ship.
    z_gate = 7.42
    part.box(((gate[1] + FORE) / 2, DECK + 0.95, z_gate), (FORE - gate[1], 1.9, 0.08), "hull")

    # ---------------- superstructure
    house = (-22.4, 0)
    part.slab(house[0], DECK + 2.5, 0, 9.4, 2.5, 8.6, "cream_paint")
    part.slab(house[0], DECK + 2.62, 0, 9.9, 0.12, 9.1, "cream_paint")
    wheel = house[0] + 1.7
    part.slab(wheel, DECK + 5.0, 0, 5.0, 2.4, 7.0, "cream_paint")
    part.slab(wheel, DECK + 5.16, 0, 5.7, 0.16, 7.7, "cream_paint")
    part.slab(wheel, DECK + 5.19, 0, 5.9, 0.05, 7.9, "harbor_iron")
    for z in [-2.85 + i * 0.95 for i in range(7)]:
        part.box((wheel + 2.52, DECK + 4.1, z), (0.06, 0.95, 0.68), "glass")
        part.box((wheel + 2.5, DECK + 4.1, z), (0.05, 1.08, 0.82), "harbor_iron")
    for side in (1, -1):
        for x in (-1.7, -0.6, 0.5, 1.6):
            part.box((wheel + x, DECK + 4.1, side * 3.52), (0.72, 0.95, 0.06), "glass")
            part.box((wheel + x, DECK + 4.1, side * 3.5), (0.86, 1.08, 0.05), "harbor_iron")
        for x in (-3.4, -1.6, 0.9, 3.5):
            part.tube([(house[0] + x, DECK + 1.55, side * 4.28), (house[0] + x, DECK + 1.55, side * 4.36)], 0.24, "harbor_iron", 16, smooth=False)
            part.tube([(house[0] + x, DECK + 1.55, side * 4.35), (house[0] + x, DECK + 1.55, side * 4.37)], 0.18, "window" if (x, side) == (0.9, 1) else "glass", 16, smooth=False)
        part.box((house[0] + 2.2, DECK + 1.0, side * 4.32), (0.8, 1.95, 0.08), "harbor_green")
    railing(part, [(house[0] - 4.8, DECK + 2.62, 4.4), (house[0] - 4.8, DECK + 2.62, -4.4)], (0.5, 1), 0.95, 1.8, "harbor_iron", 0.025, 0.03)
    for side in (1, -1):
        railing(part, [(wheel - 2.6, DECK + 2.62, side * 4.4), (house[0] - 4.8, DECK + 2.62, side * 4.4)], (0.5, 1), 0.95, 1.8, "harbor_iron", 0.025, 0.03)
    railing(part, [(wheel - 2.6, DECK + 5.19, -3.7), (wheel - 2.6, DECK + 5.19, 3.7), (wheel + 2.6, DECK + 5.19, 3.7), (wheel + 2.6, DECK + 5.19, -3.7), (wheel - 2.6, DECK + 5.19, -3.7)], (0.5, 1), 0.8, 1.8, "harbor_iron", 0.02, 0.025)
    # The funnel leans aft a little: buff with a black top and a ladder.
    f = house[0] - 2.9
    lean = lambda y: f - (y - DECK) * 0.045
    ring = lambda y0, y1, r, mat: part.tube([(lean(y0), y0, 0), (lean(y1), y1, 0)], r, mat, 28, smooth=True)
    ring(DECK + 2.6, DECK + 7.2, 1.28, "buff")
    ring(DECK + 7.2, DECK + 8.7, 1.3, "soot")
    for y in (DECK + 2.75, DECK + 5.0, DECK + 7.15):
        ring(y, y + 0.12, 1.36, "buff" if y < DECK + 7 else "harbor_iron")
    part.tube([(lean(DECK + 8.62), DECK + 8.62, 0), (lean(DECK + 8.78), DECK + 8.78, 0)], 1.42, "soot", 28, smooth=False)
    part.tube([(lean(DECK + 8.78), DECK + 8.79, 0), (lean(DECK + 8.8), DECK + 8.8, 0)], 1.18, "ink", 28, smooth=False)
    part.rod((f - 1.75, DECK + 2.6, 0.5), (f - 2.05, DECK + 9.0, 0.5), 0.09, "harbor_iron")
    for z in (-2.4, 2.4):  # cowl ventilators
        x = house[0] + -4.0
        part.tube(rounded_path([(x, DECK + 2.6, z), (x, DECK + 4.2, z), (x + 0.75, DECK + 4.25, z)], 0.4, 6), [0.24] * 8 + [0.42], "buff", 14, caps=False)
    part.tube([(wheel - 1.6, DECK + 5.2, 1.6), (wheel - 1.6, DECK + 8.2, 1.6)], 0.045, "harbor_iron", 6)
    part.tube(rounded_path([(wheel - 0.6, DECK + 5.2, -1.6), (wheel - 0.6, DECK + 6.4, -1.6), (wheel + 0.1, DECK + 6.4, -1.6)], 0.25, 4), 0.07, "buff", 8)

    # ---------------- the mast, held by shrouds and a forestay
    m = -9.6
    part.tube([(m, DECK, 0), (m, DECK + 9, 0), (m, DECK + 17.2, 0)], [0.3, 0.26, 0.15], "harbor_iron", 14)
    for y, r in ((DECK + 0.5, 0.42), (DECK + 9.2, 0.34), (DECK + 14.6, 0.27), (DECK + 16.4, 0.22)):
        part.tube([(m, y - 0.1, 0), (m, y + 0.1, 0)], r, "harbor_iron", 14, smooth=False)
    part.bar((m, DECK + 14.6, -0.75), (m, DECK + 14.6, 0.75), 0.09, 0.09, "harbor_iron")
    part.bar((m, DECK + 16.4, -0.45), (m, DECK + 16.4, 0.45), 0.08, 0.08, "harbor_iron")
    for side in (1, -1):
        feet = [(m + dx, DECK + 0.2, side * 7.3) for dx in (-2.6, -0.9, 0.9)]
        for foot in feet:
            part.rod((m, DECK + 14.5, side * 0.2), foot, 0.045, "ink", 5)
        for i in range(1, 9, 2):  # ratlines
            t = i / 14
            a, b = (Vector(foot).lerp(Vector((m, DECK + 14.5, side * 0.2)), t) for foot in (feet[0], feet[2]))
            part.rod(a, b, 0.024, "ink", 4)
    part.rod((m, DECK + 16.3, 0), (33.6, sheer(34) + 0.1, 0), 0.045, "ink", 5)
    part.rod((m, DECK + 15.8, 0), (wheel, DECK + 5.2, 0), 0.04, "ink", 5)

    # ---------------- on deck: hatch, winch, bollards, a windlass
    part.slab(-3.2, DECK + 0.85, 0, 7.6, 0.85, 5.0, "harbor_iron")
    for i in range(12):
        part.slab(-6.75 + i * 0.645, DECK + 0.95, 0, 0.6, 0.1, 5.2, "harbor_timber")
    part.slab(-12.6, DECK + 0.25, 0, 1.4, 0.25, 2.0, "harbor_iron")
    part.tube([(-12.6, DECK + 0.75, -0.8), (-12.6, DECK + 0.75, 0.8)], 0.42, "soot", 16)
    for z in (-0.85, 0.85):
        part.tube([(-12.6, DECK + 0.75, z - 0.05), (-12.6, DECK + 0.75, z + 0.05)], 0.62, "harbor_iron", 18, smooth=False)
    for x, z in ((12.4, 5.9), (13.3, 5.9), (-16, 5.9), (-15.2, 5.9), (12.4, -5.9), (13.3, -5.9)):
        part.tube([(x, DECK, z), (x, DECK + 0.62, z)], 0.17, "harbor_iron", 12)
        part.tube([(x, DECK + 0.6, z), (x, DECK + 0.7, z)], 0.24, "harbor_iron", 12, smooth=False)
    y = FORE_DECK
    part.slab(27.6, y + 0.3, 0, 1.6, 0.3, 3.0, "harbor_iron")
    part.tube([(27.6, y + 0.75, -1.7), (27.6, y + 0.75, 1.7)], 0.3, "soot", 14)
    for z in (-1.0, 0, 1.0):
        part.tube([(27.6, y + 0.75, z - 0.09), (27.6, y + 0.75, z + 0.09)], 0.55, "harbor_iron", 16, smooth=False)

    repairs(part, us[first], us[last])
    for side in (1, -1):  # a margin plank follows the plating
        for x0, x1 in ((-31.4, FORE - 0.1), (FORE + 0.15, 33.6)):
            rim = edge_line(side, x0, x1, raised=0.012, inset=0.06)
            inner = [(x, y, side * max(0.02, abs(z) - 0.42)) for x, y, z in rim]
            part.add(rim + inner, [(i, i + 1, len(rim) + i + 1, len(rim) + i)[::side] for i in range(len(rim) - 1)], "harbor_timber")
    house_ends(part, house[0])
    on_deck(part, rng)
    crane(part)
    return part.build()


def coil(part, x, y, z, wide, turns, mat="rope", thick=0.024):
    """A rope laid down in a flat coil."""
    count = turns * 14
    part.tube([(x + math.cos(TAU * i / 14) * wide * (1 - 0.7 * i / count), y + thick + 0.012 * math.sin(i * 0.9), z + math.sin(TAU * i / 14) * wide * (1 - 0.7 * i / count)) for i in range(count + 1)], thick, mat, 5)


def house_ends(part, middle):
    """Doors, ports, ladders and laps on the walls of the house, which are 9.4 m long and 8.6 m wide."""
    for out, x in ((1, middle + 4.7), (-1, middle - 4.7)):
        at = lambda off, y, z: (x + out * off, DECK + y, z)
        # A steel door with rounded clips, a sill to step over and a hood that sheds the rain.
        door = 1.5 * out
        part.box(at(0.03, 1.12, door), (0.1, 2.0, 1.0), "harbor_iron")
        part.box(at(0.08, 1.12, door), (0.08, 1.84, 0.82), "harbor_green")
        part.box(at(0.1, 0.1, door), (0.24, 0.2, 1.04), "harbor_iron")
        part.box(at(0.16, 2.2, door), (0.34, 0.04, 1.2), "harbor_iron")
        part.tube([at(0.12, 1.55, door), at(0.15, 1.55, door)], 0.15, "brass", 14, smooth=False)
        part.tube([at(0.14, 1.55, door), at(0.16, 1.55, door)], 0.11, "glass", 14, smooth=False)
        for y in (0.45, 1.1, 1.8):
            for s in (-1, 1):
                part.bar(at(0.15, y, door + s * 0.43), at(0.15, y + 0.12, door + s * 0.31), 0.05, 0.04, "harbor_iron")
        # Ports with a rim, a hinged glass and a brow over it.
        for z in (-3.3, -1.9, -0.4, 0.4, 1.9, 3.3):
            if abs(z - door) < 1.0 or abs(z + door * 2.2) < 0.6:
                continue
            part.tube([at(-0.02, 1.55, z), at(0.07, 1.55, z)], 0.27, "harbor_iron", 18, smooth=False)
            part.tube([at(0.06, 1.55, z), at(0.1, 1.55, z)], 0.21, "brass", 18, smooth=False)
            part.tube([at(0.09, 1.55, z), at(0.11, 1.55, z)], 0.165, "window" if z == 1.9 else "glass", 18, smooth=False)
            part.tube([at(0.1, 1.55 + 0.3 * math.sin(a), z + 0.33 * math.cos(a)) for a in [0.4 + i * 0.39 for i in range(7)]], 0.022, "cream_paint", 5)
            part.rivet(at(0.09, 1.55, z + 0.25), (out, 0, 0), 0.035, "brass")
        # A ladder up to the boat deck.
        rungs = -3.3 * out
        for s in (-0.2, 0.2):
            part.bar(at(0.14, 0.05, rungs + s), at(0.14, 3.4, rungs + s), 0.05, 0.03, "harbor_iron")
        for i in range(11):
            part.rod(at(0.14, 0.3 + i * 0.29, rungs - 0.2), at(0.14, 0.3 + i * 0.29, rungs + 0.2), 0.014, "harbor_iron", 6)
        # Laps between the plates, with rivets on both sides, and a rail for the hands when the ship rolls.
        for z in (-2.7, 0.0, 2.7):
            part.box(at(0.008, 1.25, z), (0.03, 2.4, 0.12), "cream_paint")
            for i in range(14):
                for s in (-0.035, 0.035):
                    part.rivet(at(0.024, 0.2 + i * 0.165, z + s), (out, 0, 0), 0.016, "cream_paint")
        for a, b in ((-2.9, 0.75), (2.25, 4.1)) if out > 0 else ((-4.1, -2.25), (-0.75, 2.9)):
            part.tube([at(0.12, 1.05, a), at(0.12, 1.05, b)], 0.018, "brass", 7)
            for i in range(3):
                z = a + 0.08 + (b - a - 0.16) * i / 2
                part.rod(at(0, 1.05, z), at(0.12, 1.05, z), 0.014, "harbor_iron", 6)
        # Red buckets of sand under a plank, and a lamp in a cage over the door.
        for i in range(4):
            z = out * (3.0 + i * 0.36)
            part.tube([at(0.17, 0.62, z), at(0.17, 0.86, z)], [0.1, 0.13], "red_lead", 12, smooth=False)
            part.tube([at(0.17, 0.855, z), at(0.17, 0.865, z)], 0.118, "gravel", 12, smooth=False)
        part.box(at(0.17, 0.6, out * 3.54), (0.3, 0.04, 1.5), "harbor_timber")
        part.tube([at(0, 2.36, door), at(0.2, 2.36, door)], 0.05, "harbor_iron", 8)
        part.blob(at(0.24, 2.33, door), (0.09, 0.12, 0.09), "lamp", rings=6, sides=10)
        part.box((x + out * 0.03, DECK + 0.09, 0), (0.1, 0.18, 8.7), "harbor_iron")
    for side in (1, -1):
        part.box((middle, DECK + 0.09, side * 4.33), (9.5, 0.18, 0.1), "harbor_iron")
        for x in (-4.0, -2.5, 0.0, 1.55, 2.85, 4.2):
            part.box((middle + x, DECK + 1.25, side * 4.308), (0.12, 2.4, 0.03), "cream_paint")
            for i in range(14):
                for s in (-0.035, 0.035):
                    part.rivet((middle + x + s, DECK + 0.2 + i * 0.165, side * 4.324), (0, 0, side), 0.016, "cream_paint")
        door = (middle + 2.2, side * 4.36)
        for x in (-0.46, 0.46):
            part.box((door[0] + x, DECK + 1.06, side * 4.35), (0.1, 2.12, 0.14), "harbor_iron")
        part.box((door[0], DECK + 2.07, side * 4.35), (1.02, 0.1, 0.14), "harbor_iron")
        part.box((door[0], DECK + 0.1, side * 4.4), (1.04, 0.2, 0.24), "harbor_iron")
        part.box((door[0], DECK + 2.2, side * 4.46), (1.2, 0.04, 0.34), "harbor_iron")
        part.tube([(door[0], DECK + 1.55, side * 4.36), (door[0], DECK + 1.55, side * 4.4)], 0.15, "brass", 14, smooth=False)
        part.tube([(door[0], DECK + 1.55, side * 4.39), (door[0], DECK + 1.55, side * 4.41)], 0.11, "glass", 14, smooth=False)
        for y in (0.45, 1.1, 1.8):
            part.bar((door[0] - 0.34, DECK + y, door[1] + side * 0.02), (door[0] - 0.22, DECK + y + 0.12, door[1] + side * 0.02), 0.05, 0.04, "harbor_iron")


# What stands on the deck and stops a runner. `harbor.ts` has the same numbers.
BOAT = (4.6, -5.0)
STACK = (14.6, -3.3)
LOCKERS = ((-14.6, -6.55), (17.8, -6.45))
VENTS = ((-14.9, 3.1), (2.2, 3.6), (2.0, -3.4), (21.6, -4.6))


def on_deck(part, rng):
    """The ship is in for repair: a boat under canvas, a hatch half covered, new planks going into the deck, and gear put away along the rails."""
    y = DECK
    # The tarpaulin over the hatch hangs down its sides, held by battens and wedges.
    x0, x1, deep = -7.12, -2.3, 2.72
    across = [(-deep, 0.44), (-deep, 0.99)] + [(-deep + deep * 2 * i / 10, 1.0) for i in range(1, 10)] + [(deep, 0.99), (deep, 0.44)]
    rows = 14
    verts = []
    for i in range(rows + 1):
        x = x0 + (x1 - x0) * i / rows
        for z, high in across:
            wave = 0.03 * noise.noise(Vector((x * 1.7, z * 1.7, 3)))
            verts.append((x + 0.12 * noise.noise(Vector((z, 5, 1))) * (i == rows), y + high + (wave + 0.012 if high > 0.9 else 0), z + (wave if high < 0.9 else 0)))
    n = len(across)
    part.add(verts, [(i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k) for i in range(rows) for k in range(n - 1)], "canvas_slate", True)
    for side in (1, -1):
        part.box(((x0 + x1) / 2, y + 0.62, side * 2.76), (x1 - x0 - 0.1, 0.07, 0.03), "harbor_iron")
        for i in range(6):
            x = x0 + 0.4 + i * 0.82
            part.box((x, y + 0.6, side * 2.82), (0.06, 0.2, 0.1), "harbor_iron")
            part.box((x + 0.05, y + 0.63, side * 2.8), (0.18, 0.06, 0.05), "pine_board")
    for x in (x0 + 1.1, x0 + 3.3):
        part.tube([(x, y + 0.5, -2.8), (x, y + 1.05, -2.7), (x + 0.05, y + 1.045, 0), (x, y + 1.05, 2.7), (x, y + 0.5, 2.8)], 0.02, "rope", 5)
    for i in range(4):  # rings to lift the bare boards by
        for z in (-1.9, 1.9):
            part.tube([(-1.62 + i * 0.645 + 0.07 * math.cos(a), y + 0.966, z + 0.07 * math.sin(a)) for a in [TAU * k / 10 for k in range(11)]], 0.012, "harbor_iron", 4)

    # Steam runs forward to the winches in a lagged pipe, on saddles.
    line = [(-17.7, y + 0.5, -3.05), (-17.2, y + 0.16, -3.05), (23.2, y + 0.16, -3.05)]
    part.tube(rounded_path([Vector(p) for p in line], 0.2, 4), 0.055, "linen", 8)
    for i in range(18):
        x = -16.6 + i * 2.3
        part.box((x, y + 0.05, -3.05), (0.1, 0.1, 0.26), "harbor_timber")
        part.box((x, y + 0.215, -3.05), (0.05, 0.015, 0.15), "harbor_iron")
    part.tube([(-12.6, y + 0.16, -3.05), (-12.6, y + 0.16, -1.0)], 0.04, "linen", 7)
    part.tube([(-12.6, y + 0.16, -2.4), (-12.6, y + 0.36, -2.4)], 0.03, "brass", 7)
    flat_ring(part, (-12.6, y + 0.36, -2.4), (0, 1, 0), 0.07, 0.1, 0.02, "red_lead", 14)

    # The boat stands on chocks under its cover.
    bx, bz = BOAT
    half = lambda t: 0.98 * (1 - abs(t) ** 2.6)
    stations = [-1 + i / 8 for i in range(17)]
    ribs = [(0.12, 0.24), (0.42, 0.74), (0.72, 0.95), (1.0, 1.0)]
    hull = [(bx + t * 3.2 * (0.93 + 0.07 * h), y + 0.2 + h * 0.86 + 0.16 * t * t * h, bz + side * half(t) * w) for side in (1, -1) for t in stations for h, w in ribs]
    m, k = len(stations), len(ribs)
    for s, side in enumerate((1, -1)):
        base = s * m * k
        part.add(hull, [(base + i * k + j, base + (i + 1) * k + j, base + (i + 1) * k + j + 1, base + i * k + j + 1)[::side] for i in range(m - 1) for j in range(k - 1)], "cream_paint", True)
        for j, r in ((1, 0.012), (2, 0.012), (3, 0.035)):
            part.tube([Vector(hull[base + i * k + j]) + Vector((0, 0, side * 0.01)) for i in range(m)], r, "harbor_timber" if j == 3 else "cream_paint", 5)
    part.bar((bx - 2.9, y + 0.26, bz), (bx + 2.9, y + 0.26, bz), 0.1, 0.2, "harbor_timber")
    cover = [(bx + t * 3.24, y + 1.08 + 0.16 * t * t + 0.34 * (1 - abs(w) ** 1.4) * (1 - 0.6 * t * t) - 0.16 * (abs(w) == 1) + 0.02 * noise.noise(Vector((t * 9, w * 3, 1))), bz + w * (half(t) + 0.05)) for t in stations for w in (-1, -0.96, -0.5, 0, 0.5, 0.96, 1)]
    part.add(cover, [(i * 7 + j, i * 7 + j + 1, (i + 1) * 7 + j + 1, (i + 1) * 7 + j) for i in range(m - 1) for j in range(6)], "canvas_ochre", True)
    for i in range(2, m - 2, 2):  # lashings under the keel
        a, b = Vector(cover[i * 7]), Vector(cover[i * 7 + 6])
        part.tube([a, (a.x, y + 0.5, bz - half(stations[i]) * 0.8), (a.x, y + 0.24, bz), (b.x, y + 0.5, bz + half(stations[i]) * 0.8), b], 0.012, "rope", 4)
    for x in (bx - 1.7, bx + 1.7):
        part.box((x, y + 0.14, bz), (0.24, 0.28, 1.5), "harbor_timber")
        for s in (-1, 1):
            part.bar((x, y + 0.2, bz + s * 0.72), (x, y + 0.62, bz + s * 0.86), 0.2, 0.12, "harbor_timber")

    # Rotten planks have been lifted, and new ones are going in.
    for i in range(7):
        z = -6.0 + i * 0.3
        a, b = 15.4 + rng.uniform(-0.6, 0.4), 20.2 + rng.uniform(-0.5, 0.6)
        part.box(((a + b) / 2, y + 0.004, z), (b - a, 0.012, 0.3), "ink")
        if i < 4:
            part.box(((a + b) / 2, y + 0.016, z), (b - a - 0.03, 0.03, 0.27), "pine_board")
        else:
            for x in (16.2, 17.3, 18.4, 19.5):
                part.box((x, y + 0.016, z), (0.16, 0.01, 0.3), "harbor_timber")
    sx, sz = STACK
    for layer in range(4):
        for i in range(5 - (layer == 3) * 2):
            part.box((sx - 1.2 + rng.uniform(-0.12, 0.12), y + 0.14 + layer * 0.09, sz - 0.62 + i * 0.29 - 0.6), (4.0 + rng.uniform(-0.3, 0.2), 0.06, 0.26), "pine_board")
        for x in (-2.6, 0.2):
            part.box((sx + x, y + 0.095 + layer * 0.09, sz - 0.62), (0.07, 0.03, 1.5), "harbor_timber")
    for x in (15.9, 18.3):  # sawhorses with a plank half cut
        part.bar((x, y + 0.72, -4.05), (x, y + 0.72, -3.25), 0.09, 0.1, "harbor_timber")
        for s in (-1, 1):
            for d in (-0.2, 0.2):
                part.bar((x, y + 0.7, -3.65 + s * 0.3), (x + d, y, -3.65 + s * 0.42), 0.06, 0.05, "harbor_timber")
    part.box((17.1, y + 0.79, -3.62), (3.5, 0.045, 0.27), "pine_board")
    part.box((17.5, y + 0.85, -3.62), (0.62, 0.1, 0.012), "zinc")
    part.box((17.12, y + 0.86, -3.62), (0.14, 0.13, 0.035), "harbor_timber")
    for x, z, w in ((16.4, -3.2, 0.16), (17.9, -4.3, 0.12), (15.1, -4.6, 0.1)):
        part.box((x, y + 0.02, z), (w * 2, 0.03, w), "pine_board")
    # Pitch for the seams, kept warm.
    part.tube([(20.9, y + 0.12, -5.9), (20.9, y + 0.5, -5.9)], 0.24, "soot", 14, smooth=False)
    part.tube([(20.9, y + 0.45, -5.9), (20.9, y + 0.78, -5.9)], [0.2, 0.27], "harbor_iron", 14, smooth=False)
    part.tube([(20.9, y + 0.72, -5.9), (20.9, y + 0.73, -5.9)], 0.24, "ink", 14, smooth=False)
    part.rod((20.95, y + 0.6, -5.85), (21.25, y + 1.15, -5.6), 0.018, "harbor_timber", 6)

    # Gear along the rails.
    for x, z in LOCKERS:
        part.box((x, y + 0.36, z), (1.7, 0.6, 0.66), "harbor_green")
        part.box((x, y + 0.69, z), (1.8, 0.06, 0.74), "harbor_timber")
        for d in (-0.7, 0.7):
            part.box((x + d, y + 0.04, z), (0.1, 0.08, 0.6), "harbor_timber")
            part.box((x + d * 0.8, y + 0.62, z + 0.34), (0.05, 0.2, 0.02), "harbor_iron")
    for x, z in VENTS:
        part.tube([(x, y, z), (x, y + 0.06, z)], 0.28, "harbor_iron", 14, smooth=False)
        part.tube([(x, y, z), (x, y + 0.62, z)], 0.17, "buff", 14)
        part.tube([(x, y + 0.56, z), (x, y + 0.6, z), (x, y + 0.72, z), (x, y + 0.78, z)], [0.3, 0.32, 0.24, 0.05], "buff", 16)
    for x, z, w in ((13.9, 5.5, 0.42), (-17.0, 5.4, 0.36), (-11.2, -5.4, 0.45), (11.4, -5.6, 0.36), (-15.4, -4.4, 0.3)):
        coil(part, x, y, z, w, 5)
    for x in (12.85, -15.6):  # turns of rope around the bollards
        for i in range(3):
            h = y + 0.2 + i * 0.075
            part.tube([(x - 0.45, h, 5.9), (x - 0.62, h, 5.68), (x, h, 5.9), (x + 0.62, h, 5.68), (x + 0.66, h, 6.1), (x, h + 0.02, 5.9), (x - 0.6, h, 6.12), (x - 0.45, h, 5.9)], 0.028, "rope", 5)
    part.tube([(-10.2, y + 0.03, -4.9), (-9.0, y + 0.03, -5.3), (-7.8, y + 0.03, -4.7), (-6.4, y + 0.03, -5.2), (-5.2, y + 0.03, -5.0)], 0.024, "rope", 5)
    # Lifebuoys on the rail.
    for x, side in ((-9, 1), (9, -1), (-20.5, -1)):
        flat_ring(part, (x, y + 0.72, side * 7.28), (0, 0, side), 0.2, 0.36, 0.09, "red_lead", 20)


FORE_DECK = -1.7
CRANE = (9.5, 4.4)


def crane(part):
    """A slewing crane on a riveted pedestal. The jib is 20 m of lattice and points out over the bow, along +x in the game."""
    x, z = CRANE
    foot = DECK
    part.tube([(x, foot, z), (x, foot + 0.24, z)], 2.0, "soot", 32, smooth=False)
    part.tube([(x, foot + 0.22, z), (x, foot + 0.46, z)], 1.78, "soot", 32, smooth=False)
    part.tube([(x, foot + 0.44, z), (x, foot + 3.85, z)], [1.5, 1.42], "soot", 32)
    for y, r in ((2.05, 1.55), (3.6, 1.62), (3.9, 1.86), (4.15, 1.62)):
        part.tube([(x, foot + y, z), (x, foot + y + 0.22, z)], r, "soot", 32, smooth=False)
    part.tube([(x, foot + 4.46, z), (x, foot + 5.39, z)], [1.3, 1.05], "soot", 28)
    for i in range(24):
        a = TAU * i / 24
        d = Vector((math.cos(a), 0, math.sin(a)))
        for y, r in ((0.75, 1.5), (1.5, 1.48), (2.4, 1.46), (3.3, 1.44), (4.05, 1.86)):
            part.rivet(Vector((x, foot + y, z)) + d * r, d, 0.05, "soot")
        if i % 4 == 0:
            part.bar(Vector((x, foot + 0.50, z)) + d * 1.5, Vector((x, foot + 3.74, z)) + d * 1.44, 0.16, 0.05, "soot", d)
    # Steam chest, lagged feed and brass unions.
    part.tube([(x - 2, foot, z), (x - 2, foot + 2.9, z)], .59, "harbor_green", 14)
    for h in (.2, 1.9, 2.76):
        part.tube([(x - 2, foot + h, z), (x - 2, foot + h + .12, z)], .63, "buff", 14)
    part.tube(rounded_path([(x - 2, foot + 2.9, z), (x - 2, foot + 4.75, z), (x, foot + 4.75, z)], .4, 6), .16, "glazed", 10)
    # The jib starts at the slewing head and points along the game's +x, which is a turn of 0.38 in the frame of the ship.
    out = Vector((math.cos(0.3805), 0, math.sin(-0.3805)))
    across = Vector((-out.z, 0, out.x))
    head = Vector((x, foot + 5.17, z))
    heel, tip = head + out * 0.95 + Vector((0, 0.1, 0)), Vector(JIB_TIP)
    for s in (-1, 1):
        part.bar(head + across * s * 0.75 - out * 1.1, head + across * s * 0.75 + out * 1.3, 0.12, 0.7, "soot")
        part.bar(head + across * s * 0.6 - out * 0.9, head + across * s * 0.6 - out * 1.35 + Vector((0, 3.1, 0)), 0.14, 0.2, "soot")
        part.bar(head + across * s * 0.6 + out * 0.6, head + across * s * 0.6 - out * 1.35 + Vector((0, 3.1, 0)), 0.12, 0.16, "soot")
    drum = head - out * 1.35 + Vector((0, 3.1, 0))
    part.tube([drum - across * 0.85, drum + across * 0.85], 0.34, "harbor_iron", 18)
    for s in (-1, 1):
        part.tube([drum + across * (s * 0.8 - 0.07), drum + across * (s * 0.8 + 0.07)], 0.62, "harbor_iron", 22, smooth=False)
    along = (tip - heel).normalized()
    top = across.cross(along).normalized()
    if top.y < 0:
        top = -top
    long = (tip - heel).length
    size = lambda t: (0.62 * min(1, 0.35 + t * 5) * (1 - 0.62 * t), 0.62 * min(1, 0.3 + t * 5) * (1 - 0.6 * t))
    chord = lambda t, s, u: heel + along * long * t + across * s * size(t)[0] + top * u * size(t)[1]
    bays = 14
    for s in (-1, 1):
        for u in (-1, 1):
            for i in range(bays):
                part.bar(chord(i / bays, s, u), chord((i + 1) / bays, s, u), 0.19, 0.19, "harbor_iron", top)
    for i in range(bays):
        a, b = i / bays, (i + 1) / bays
        for s in (-1, 1):
            part.bar(chord(a, s, -1 if i % 2 else 1), chord(b, s, 1 if i % 2 else -1), 0.11, 0.11, "harbor_iron", across)
        for u in (-1, 1):
            part.bar(chord(a, -1 if i % 2 else 1, u), chord(b, 1 if i % 2 else -1, u), 0.1, 0.1, "harbor_iron", top)
        part.bar(chord(b, -1, -1), chord(b, 1, -1), 0.11, 0.11, "harbor_iron", top)
    # Hands and hooks have polished the underside of the last stretch.
    part.tube([chord(0.5, 0, -1) - top * 0.1, chord(0.97, 0, -1) - top * 0.1], 0.07, "rail", 8)
    part.tube([tip - across * 0.34, tip + across * 0.34], 0.52, "harbor_iron", 24, smooth=False)
    part.tube([tip - across * 0.36, tip + across * 0.36], 0.18, "brass", 14, smooth=False)
    for s in (-0.3, 0.3):
        part.rod(drum + across * s + Vector((0, 0.3, 0)), tip + across * s * 0.5 + Vector((0, 0.45, 0)), 0.045, "ink", 5)
        part.rod(drum + across * s * 1.5 + Vector((0, 0.3, 0)), chord(0.62, s * 2, 1), 0.04, "ink", 5)
    hook = tip + out * 0.45 + Vector((0, -7.4, 0))
    for s in (-0.16, 0.16):
        part.rod(tip + out * 0.48 + across * s, hook + across * s * 0.8, 0.04, "ink", 5)
    part.box(hook - Vector((0, 0.35, 0)), (0.42, 0.8, 0.42), "harbor_iron")
    part.tube([hook - Vector((0, 0.5, 0)) + across * -0.28, hook - Vector((0, 0.5, 0)) + across * 0.28], 0.3, "soot", 14, smooth=False)
    c = hook - Vector((0, 1.3, 0))
    part.tube([c + Vector((0, 0.55, 0)), c + Vector((0, 0.3, 0)), *[c + out * math.sin(a) * 0.3 + Vector((0, math.cos(a) * 0.3 - 0.02, 0)) for a in (0.5, 1.2, 1.9, 2.6, 3.3, 4.0, 4.6)]], [0.06, 0.07, 0.085, 0.09, 0.095, 0.095, 0.09, 0.07, 0.03], "harbor_iron", 8)


# In the frame of the ship. `JIB_TIP` hangs over the gate.
def to_ship(x, y, z):
    turn, cx, cz = -0.3805, -31.3, -479.8
    dx, dz = x - cx, z - cz
    return (dx * math.cos(turn) - dz * math.sin(turn), y, dx * math.sin(turn) + dz * math.cos(turn))


JIB_TIP = to_ship(-12.9, 9.8, -471.0)


# ---------------------------------------------------------------- timber
HARD = -25.0


def shoe(part, foot, mat="harbor_iron", size=1.25):
    """An iron shoe on a pad of two courses of stone, where a timber leg meets the ground."""
    x, y, z = foot
    rng = random.Random(int(x * 31 + z * 17))
    for course, (wide, high) in enumerate(((size * 2.05, 0.62), (size * 1.75, 0.56))):
        top = y - 0.56 if course == 0 else y
        for i in range(2):
            for k in range(2):
                w = wide / 2
                part.stone((x + (i - 0.5) * w, top - high / 2, z + (k - 0.5) * w), (w - 0.03, high - 0.02, w - 0.03), "granite", rng, 0.07, 0.01)
    part.slab(x, y + 0.16, z, size * 1.2, 0.18, size * 1.2, mat)
    part.slab(x, y + 0.72, z, size * 0.98, 0.56, size * 0.98, mat)
    for a in (-0.4, 0, 0.4):
        for sx, sz in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            for up in (0.3, 0.58):
                part.rivet((x + sx * size * 0.49 + sz * a * size * 0.9, y + up, z + sz * size * 0.49 + sx * a * size * 0.9), (sx, 0, sz), 0.055, mat)


def gusset(part, center, out, wide, high, mat="harbor_iron", spin=0.0):
    """A steel plate with four bolts over a joint."""
    c, out = Vector(center), Vector(out).normalized()
    side = out.cross(Vector((0, 1, 0))).normalized()
    up = side.cross(out)
    a, b = side * math.cos(spin) + up * math.sin(spin), up * math.cos(spin) - side * math.sin(spin)
    front = [c + out * 0.05 + a * i * wide / 2 + b * k * high / 2 for i, k in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    back = [p - out * 0.07 for p in front]
    part.add(front + back, [(0, 1, 2, 3), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], mat)
    for i in (-1, 1):
        for k in (-1, 1):
            part.rivet(c + out * 0.05 + a * i * wide * 0.33 + b * k * high * 0.33, out, 0.06, mat)


def braced(part, a0, a1, b0, b1, out, thick, brace, low=0.12, high=0.86):
    """Two legs with a crossed pair of braces bolted between them."""
    a0, a1, b0, b1, out = map(Vector, (a0, a1, b0, b1, out))
    out = out.normalized()
    lift = out * (thick / 2)
    for p, q in ((a0.lerp(a1, low), b0.lerp(b1, high)), (b0.lerp(b1, low), a0.lerp(a1, high))):
        part.bar(p + lift, q + lift, 0.22, brace, "harbor_timber", out.cross(q - p))
        lift = out * (thick / 2 - 0.03)
    middle = (a0.lerp(a1, low) + b0.lerp(b1, high)) / 2
    gusset(part, middle + out * (thick / 2 + 0.1), out, 0.62, 0.62, spin=0.75)
    for p in (a0.lerp(a1, low), b0.lerp(b1, low), a0.lerp(a1, high), b0.lerp(b1, high)):
        gusset(part, p + out * (thick / 2 + 0.1), out, 0.62, 0.7)


CRADLES = (24.0, 13.6, 2.8, -7.9, -18.4, -26.6)


def cradles():
    """Oak cradles under the ship, in the frame of the ship."""
    part = Piece("harbor_cradles")
    for s in CRADLES:
        # How far out the hull still sits a little above the keel.
        def bottom(w):
            best = None
            for i in range(1, 60):
                y = KEEL + i * 0.12
                low, high = 0.0, 1.0
                for _ in range(24):
                    middle = (low + high) / 2
                    low, high = (middle, high) if skin(middle, y).x > s else (low, middle)
                if skin(low, y).z >= w:
                    best = y
                    break
            return best
        w = next(w for w in (6.3, 5.4, 4.6, 3.8, 3.0, 2.2, 1.5, 1.1) if bottom(w) and bottom(w) < -15.6)
        rest = bottom(w)
        # Blocks under the keel carry most of the weight.
        shoe_top = HARD + 0.9
        rng = random.Random(int(s * 10))
        for i in range(2):
            for k in range(2):
                part.stone((s + (i - 0.5) * 1.3, HARD + 0.45, (k - 0.5) * 1.3), (1.27, 0.9, 1.27), "granite", rng, 0.08)
        y = shoe_top
        level = 0
        while y < KEEL - 0.42:
            high = min(0.52, KEEL - 0.4 - y)
            for k in (-0.45, 0.45):
                size = (2.1, high - 0.02, 0.62) if level % 2 else (0.62, high - 0.02, 2.1)
                at = (s, y + high / 2, k) if level % 2 else (s + k, y + high / 2, 0)
                part.box(at, size, "harbor_timber")
            y += high
            level += 1
        for side in (1, -1):
            top = rest - 0.62
            foot = HARD + 1.18
            legs = []
            for d in (-1, 1):
                p0, p1 = Vector((s + d * 2.45, foot, side * (w + 1.0))), Vector((s + d * 1.75, top, side * w))
                part.bar(p0, p1, 1.05, 1.05, "harbor_timber", (1, 0, 0))
                shoe(part, p0, size=1.45)
                legs.append((p0, p1))
            part.box((s, top + 0.02, side * w), (6.4, 0.9, 1.0), "harbor_timber")
            for d in (-1.75, 0, 1.75):
                part.box((s + d, top + 0.55, side * (w - 0.05)), (1.0, 0.5, 1.15), "harbor_timber")
            braced(part, *legs[0], *legs[1], (0, 0.14, side), 1.05, 0.52)
            for d in (-1.75, 1.75):
                gusset(part, (s + d, top + 0.02, side * (w + 0.52)), (0, 0, side), 0.9, 0.75)
            # A long beam ties both sides together under the keel, with a rake to the blocks.
        for d in (-1.75, 1.75):
            part.bar((s + d, HARD + 2.3, w + 1.5), (s + d, HARD + 2.3, -w - 1.5), 0.42, 0.5, "harbor_timber")
            for side in (1, -1):
                part.bar((s + d * 0.9, HARD + 1.2, side * 0.9), (s + d * 0.95, rest - 1.1, side * (w - 0.5)), 0.4, 0.4, "harbor_timber")
    return part.build()


# ---------------------------------------------------------------- the ramp from the roof to the ship
ROOF = 1.2
RAMP = (-14.0, -430.5, -466.4)
"""Its middle, and where it starts and ends."""
BEND = -446.5
"""Down to here it is steep, and from here on almost level."""
ramp_y = lambda z: ROOF + (z - RAMP[1]) * 0.3 if z > BEND else -3.6 + (z - BEND) * (1.17 / 19.9)
ramp_half = lambda z: 1.62 + 0.5 * min(1, (RAMP[1] - z) / (RAMP[1] - RAMP[2]))


def ramp():
    """A plank ramp on steel stringers from the roof of the fruit house to the gate of the ship."""
    part = Piece("harbor_ramp")
    rng = random.Random(4)
    x, z0, z1 = RAMP
    for a, b in ((z0, BEND), (BEND, z1)):
        tip = -math.atan2(ramp_y(a) - ramp_y(b), a - b)
        count = round(math.hypot(a - b, ramp_y(a) - ramp_y(b)) / 0.2)
        for i in range(count):
            z = a + (b - a) * (i + 0.5) / count
            part.at(x, ramp_y(z) + rng.uniform(-0.006, 0.006), z, tip=tip + rng.uniform(-0.012, 0.012), turn=rng.uniform(-0.002, 0.002))
            part.box((rng.uniform(-0.015, 0.015), -0.035, 0), (ramp_half(z) * 2, 0.07, 0.186), "plank")
            for s in (-1, 1):
                if z > -440:
                    part.rivet((s * (ramp_half(z) - 0.16), 0.0, 0.04), (0, 1, 0), 0.014, "harbor_iron")
    part.at()
    # A steel edge where the ramp meets the flags.
    part.slab(x, ROOF + 0.02, z0 + 0.1, 3.5, 0.05, 0.3, "harbor_iron")
    for i in range(14):
        part.rivet((x - 1.55 + i * 3.1 / 13, ROOF + 0.02, z0 + 0.12), (0, 1, 0), 0.022, "harbor_iron")
    # `side` runs from -1 at the left edge to 1 at the right one.
    down = lambda z, side, dy: Vector((x + side * ramp_half(z), ramp_y(z) + dy, z))
    for s in (-1, 1):
        for a, b in ((z0, BEND), (BEND, z1)):
            part.bar(down(min(a, z0 - 4.1), s * 0.94, -0.24), down(b, s * 0.94, -0.24), 0.16, 0.34, "harbor_iron")
            part.bar(down(a, s * 1.02, -0.05), down(b, s * 1.02, -0.05), 0.09, 0.22, "harbor_timber")
    for i in range(16):
        z = z0 - 4.3 - i * 1.95
        part.bar(down(z, -0.94, -0.24), down(z, 0.94, -0.24), 0.12, 0.2, "harbor_timber")
    # Green pipe rails that bend down into their first post, worn bright where hands take hold.
    for s in (-1, 1):
        first = z0 + 0.14
        edge = s * 0.94
        dx = edge * ramp_half(first)
        path = rounded_path([(x + dx, ROOF, first), (x + dx, ROOF + 1.27, first), down(z0 - 0.9, edge, 1.27), down(BEND, edge, 1.27), down(z1 + 0.1, edge, 1.27)], 0.24, 8)
        part.tube(path, 0.085, "harbor_green", 16)
        # The inner post stands close to the first and takes the pull.
        part.box((x + dx, ROOF + 0.55, first - 0.2), (0.15, 1.16, 0.1), "harbor_green")
        part.slab(x + dx, ROOF + 0.05, first - 0.06, 0.4, 0.05, 0.46, "harbor_iron")
        for a in (-0.14, 0.14):
            for b in (-0.17, 0.17):
                part.tube([(x + dx + a, ROOF + 0.04, first - 0.06 + b), (x + dx + a, ROOF + 0.1, first - 0.06 + b)], 0.032, "harbor_iron", 6, smooth=False)
        z = z0 - 1.0
        while z > z1 + 0.4:
            part.bar(down(z, edge, 0), down(z, edge, 1.24), 0.055, 0.13, "harbor_green", (0, 0, 1))
            part.slab(x + edge * ramp_half(z), ramp_y(z) + 0.035, z, 0.24, 0.05, 0.26, "harbor_iron")
            z -= 1.05
    # Trestles. The first stands on the quay, the last in the wet between the quay and the ship.
    for z in (-443.0,):
        top = ramp_y(z) - 0.95
        part.bar((x - 2.0, top, z), (x + 2.0, top, z), 0.5, 0.55, "harbor_timber")
        for s in (-1, 1):
            part.bar((x + s * 1.9, QUAY + 1, z), (x + s * 1.45, top - 0.2, z), 0.55, 0.55, "harbor_timber", (0, 0, 1))
            shoe(part, (x + s * 1.9, QUAY + 0.9, z), size=0.9)
        for low, high in ((0.06, 0.47), (0.52, 0.95)):
            braced(part, (x - 1.9, QUAY + 1, z), (x - 1.45, top, z), (x + 1.9, QUAY + 1, z), (x + 1.45, top, z), (0, 0, -1), 0.55, 0.3, low, high)
    near, far, belt = -453.8, -459.0, -19.4
    foot = HARD + 1.2
    leg = 1.08
    out = {-1: -16.1, 1: -12.5}
    for s in (-1, 1):
        px, qx = out[s], -11.1 if s > 0 else -16.6
        head = ramp_y(near) - 0.62
        part.bar((px, foot, near + 0.35), (px + s * -0.25, belt, near), leg, leg, "harbor_timber", (1, 0, 0))
        part.bar((px + s * -0.25, belt, near), (px + s * -0.45, head - 0.4, near), 0.86, 0.86, "harbor_timber", (1, 0, 0))
        part.bar((qx, foot, far - 0.35), (qx + s * -0.3, belt + 0.5, far), 0.98, 0.98, "harbor_timber", (1, 0, 0))
        shoe(part, (px, foot, near + 0.35), size=1.42)
        shoe(part, (qx, foot, far - 0.35), size=1.36)
        # A beam runs from leg to leg and on to the ship, with a cap where the short leg ends.
        a, b = Vector((px + s * -0.25, belt, near)), Vector((qx + s * -0.3, belt, far))
        along = (b - a).normalized()
        part.bar(a - along * 1.3, b + along * 1.9, 0.62, 0.66, "harbor_timber")
        part.box(b + Vector((0, 0.72, 0)), (1.25, 0.62, 1.35), "harbor_timber")
        side = along.cross(Vector((0, 1, 0))).normalized() * (1 if s < 0 else 1)
        for way in (1, -1):
            gusset(part, a + side * way * 0.55 + Vector((0, 0.1, 0)), side * way, 1.05, 0.95)
            gusset(part, b + side * way * 0.5, side * way, 0.95, 0.85)
        braced(part, (px, foot, near + 0.35), a, (qx, foot, far - 0.35), b, side, leg, 0.46, 0.14, 0.9)
        braced(part, (px, foot, near + 0.35), a, (qx, foot, far - 0.35), b, -side, leg, 0.46, 0.14, 0.9)
        gusset(part, (px + s * -0.45, head - 0.55, near + 0.44), (0, 0, 1), 0.9, 1.1)
    head = ramp_y(near) - 0.95
    part.bar((x - 2.3, head, near), (x + 2.3, head, near), 0.7, 0.62, "harbor_timber")
    part.bar((out[-1], belt - 0.1, near + 0.45), (out[1], belt - 0.1, near + 0.45), 0.4, 0.5, "harbor_timber")
    braced(part, (out[-1], foot, near), (out[-1] + 0.45, belt, near), (out[1], foot, near), (out[1] - 0.45, belt, near), (0, 0, 1), leg, 0.4, 0.12, 0.88)
    return part.build()


# ---------------------------------------------------------------- the fruit house
HOUSE = (-29.5, -6.5, -434.5, -414.0)
SLOT = (-15.85, -12.15)
# The parapet leaves a wider gap than the ramp needs, so that the ship can be seen from the roof.
GAP = (-17.9, -10.2)


def crate(part, x, y, z, turn, seed, size=(1.15, 0.72, 0.85), fruit=0.098):
    """A slatted pine crate full of oranges, with some of their leaves on."""
    rng = random.Random(seed)
    w, h, d = size
    part.at(x, y, z, turn)
    slat = (h - 0.09) / 4
    for k in range(4):
        up = 0.045 + slat * (k + 0.5)
        for s in (-1, 1):
            part.box((rng.uniform(-0.005, 0.005), up, s * d / 2), (w, slat - 0.04, 0.032), "pine_board")
            part.box((s * w / 2, up, 0), (0.032, slat - 0.04, d), "pine_board")
    for sx in (-1, 1):
        for sz in (-1, 1):
            part.box((sx * (w / 2 + 0.012), h / 2 + 0.01, sz * (d / 2 + 0.012)), (0.1, h + 0.02, 0.1), "pine_board")
            for k in range(4):
                part.rivet((sx * (w / 2 - 0.1), 0.045 + slat * (k + 0.5), sz * (d / 2 + 0.017)), (0, 0, sz), 0.012, "harbor_iron")
    part.box((0, 0.05, 0), (w, 0.05, d), "pine_board")
    part.box((0, h - 0.16, 0), (w - 0.06, 0.02, d - 0.06), "soot")
    nx, nz = max(2, round(w / fruit / 1.95)), max(2, round(d / fruit / 1.95))
    for layer in range(2):
        for i in range(nx - layer):
            for k in range(nz - layer):
                if layer and rng.random() < 0.42:
                    continue
                at = Vector(((i - (nx - 1 - layer) / 2) * (w - 0.1) / nx, h - 0.06 + layer * fruit * 1.25 + rng.uniform(-0.025, 0.02), (k - (nz - 1 - layer) / 2) * (d - 0.1) / nz))
                part.blob(at, (fruit, fruit * 0.94, fruit), "orange", rings=6, sides=9)
                if rng.random() < 0.34:
                    leaflet(part, at + Vector((0, fruit * 0.9, 0)), rng, 0.24)
    part.at()


def leaflet(part, at, rng, long=0.16, flat=False):
    """One citrus leaf, folded along its rib."""
    a = rng.uniform(0, TAU)
    way = Vector((math.cos(a), 0.05 if flat else rng.uniform(0.1, 0.6), math.sin(a))).normalized()
    side = way.cross(Vector((0, 1, 0))).normalized()
    up = side.cross(way)
    long *= rng.uniform(0.75, 1.25)
    rib = [at + way * long * t + up * long * (0.12 * math.sin(math.pi * t)) for t in (0, 0.3, 0.65, 1)]
    lift = up * (0.004 if flat else 0.02)
    verts = [rib[0], rib[1] + side * long * 0.2 + lift, rib[1], rib[1] - side * long * 0.2 + lift, rib[2] + side * long * 0.17 + lift, rib[2], rib[2] - side * long * 0.17 + lift, rib[3]]
    part.add(verts, [(0, 2, 1), (0, 3, 2), (1, 2, 5, 4), (2, 3, 6, 5), (4, 5, 7), (5, 6, 7)], "citrus_leaf")


def house():
    """The fruit house: brick walls, a roof of worn flags where the orchard line lands, and the green gantry that holds the line."""
    part = Piece("harbor_house")
    rng = random.Random(12)
    x0, x1, z0, z1 = HOUSE
    mid, wide = (x0 + x1) / 2, x1 - x0
    # The bed of moss between the flags. The slot for the ramp stays open.
    part.box((mid, ROOF - 0.05, (z1 + RAMP[1]) / 2), (wide - 0.5, 0.05, z1 - RAMP[1]), "harbor_seam")
    for a, b in ((x0 + 0.25, SLOT[0]), (SLOT[1], x1 - 0.25)):
        part.box(((a + b) / 2, ROOF - 0.05, (z0 + RAMP[1]) / 2), (b - a, 0.05, RAMP[1] - z0), "harbor_seam")
    for x, s in ((x0, 1), (x1, -1)):
        part.box((x + s * 0.12, ROOF + 0.26, (z0 + z1) / 2), (0.24, 0.72, z1 - z0), "harbor_brick")
    # Stone cheeks beside the ramp, under a sloping edge.
    for s, x in ((1, SLOT[0]), (-1, SLOT[1])):
        for i in range(4):
            z = RAMP[1] - 0.5 - i
            part.stone((x - s * 0.02, ROOF - 0.42, z), (0.36, 1.0, 0.97), "granite", rng, 0.03)
        for i in range(5):
            z = RAMP[1] + 0.35 - i * 1.0
            if i:
                part.stone((x - s * 0.16, ROOF + 0.07, z), (0.34, 0.2, 0.96), "granite", rng, 0.03)
        part.box((x - s * 0.05, ROOF - 1.5, (z0 + RAMP[1]) / 2), (0.3, 3, RAMP[1] - z0), "granite")
    part.box((RAMP[0], ROOF - 0.5, RAMP[1] - 0.02), (SLOT[1] - SLOT[0], 0.86, 0.12), "granite")

    # ---------------- the walls
    foot = -24.0
    part.box((mid, (ROOF - 0.3 + foot) / 2, z1 - 0.25), (wide, ROOF - 0.3 - foot, 0.5), "harbor_brick")
    part.box((mid, (ROOF - 1.4 + foot) / 2, z0 + 0.25), (wide, ROOF - 1.4 - foot, 0.5), "harbor_brick")
    for a, b in ((x0, SLOT[0]), (SLOT[1], x1)):
        part.box(((a + b) / 2, ROOF - 0.9, z0 + 0.25), (b - a, 1.3, 0.5), "harbor_brick")
    for x, s in ((x0, 1), (x1, -1)):
        part.box((x + s * 0.25, (ROOF - 0.3 + foot) / 2, (z0 + z1) / 2), (0.5, ROOF - 0.3 - foot, z1 - z0 - 0.02), "harbor_brick")
        for z in (z0 + 0.45, z0 + 7, z1 - 7, z1 - 0.45):
            part.box((x - s * 0.1, (ROOF - 2 + foot) / 2, z), (0.3, ROOF - 2 - foot, 0.9), "harbor_brick")
    for y, high in ((-22.9, 1.1), (-17.95, 0.26), (-11.6, 0.35), (-4.3, 0.3)):
        part.box((mid, y, (z0 + z1) / 2), (wide + 0.3, high, z1 - z0 + 0.3), "granite")
    # A long steel window under the roof, on the side that faces the city, and a loading door on a rail.
    y0, y1 = -3.35, -0.55
    panes = 17
    for i in range(panes):
        part.box((mid - (wide - 1.6) / 2 + (wide - 1.6) * (i + 0.5) / panes, (y0 + y1) / 2, z1 + 0.03), ((wide - 1.6) / panes, y1 - y0, 0.04), "window" if i in (3, 4, 5, 8, 11, 12, 13, 14) else "pane")
    for i in range(panes + 1):
        part.box((mid - (wide - 1.6) / 2 + (wide - 1.6) * i / panes, (y0 + y1) / 2, z1 + 0.09), (0.11 if i % 4 else 0.2, y1 - y0, 0.12), "harbor_green")
    for y in (y0, (y0 + y1) / 2 + 0.1, y1):
        part.box((mid, y, z1 + 0.09), (wide - 1.5, 0.13, 0.14), "harbor_green")
    part.box((-19.5, -8.0, z1 + 0.09), (7.6, 6.4, 0.16), "harbor_green")
    for i in range(20):
        part.box((-19.5 - 3.6 + i * 0.38, -8.0, z1 + 0.18), (0.05, 6.4, 0.05), "harbor_green")
    part.box((-18.2, -4.62, z1 + 0.2), (11.6, 0.42, 0.18), "harbor_iron")
    for x in (-22, -17):
        part.tube([(x, -4.55, z1 + 0.2), (x, -4.55, z1 + 0.42)], 0.34, "harbor_iron", 14, smooth=False)
        part.box((x, -5.2, z1 + 0.3), (0.2, 1.4, 0.08), "harbor_iron")
    part.tube(rounded_path([(-14.4, -6.3, z1 + 0.62), (-8.4, -6.3, z1 + 0.62), (-8.4, -24, z1 + 0.62)], 0.9, 8), 0.4, "glazed", 18, caps=False, seam=(0, 0, 1))
    for a, b in (((-13.6, -6.3), (-13.4, -6.3)), ((-10.8, -6.3), (-10.6, -6.3)), ((-8.4, -9.4), (-8.4, -9.6)), ((-8.4, -16), (-8.4, -16.2))):
        part.tube([(*a, z1 + 0.62), (*b, z1 + 0.62)], 0.5, "harbor_iron", 18, smooth=False)
        part.box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z1 + 0.25), (0.2, 0.2, 0.7), "harbor_iron")
    # Windows on the sea side stand under brick arches, a few of them lit. At the right the store hides the lower floors.
    for y, lit in ((-20.6, (-22.8,)), (-14.6, (-26.5, -18.7)), (-8.2, (-22.8,))):
        for x in (-26.5, -22.8, -18.7, *((-9.4,) if y == -8.2 else ())):
            arched(part, x, y, z0 - 0.02, -1, 1.5, 2.8, "window" if x in lit else "pane")

    works(part)

    # ---------------- the gantry
    hx, hz, top = -13.0, -425.0, 13.9
    green = "harbor_green"
    legs = [(sx, sz) for sx in (-1, 1) for sz in (-1, 1)]
    leg = lambda sx, sz, t: Vector((hx + sx * (1.35 - 0.62 * t), ROOF + 0.35 + (top - ROOF - 0.35) * t, hz + sz * (1.25 - 0.6 * t)))
    for sx, sz in legs:
        part.bar(leg(sx, sz, 0), leg(sx, sz, 1), 0.3, 0.3, green, (0, 0, 1))
        part.slab(hx + sx * 1.35, ROOF + 0.38, hz + sz * 1.25, 0.82, 0.4, 0.82, green)
        part.slab(hx + sx * 1.35, ROOF + 0.1, hz + sz * 1.25, 1.0, 0.12, 1.0, "harbor_iron")
    ts = [0.02, 0.26, 0.48, 0.68, 0.86]
    for t, n in zip(ts, ts[1:]):
        for sz in (-1, 1):
            part.bar(leg(-1, sz, t), leg(1, sz, n), 0.1, 0.14, green, (0, 0, 1))
            part.bar(leg(1, sz, t), leg(-1, sz, n), 0.1, 0.14, green, (0, 0, 1))
            part.bar(leg(-1, sz, n), leg(1, sz, n), 0.14, 0.18, green)
        for sx in (-1, 1):
            part.bar(leg(sx, -1, t), leg(sx, 1, n), 0.1, 0.14, green, (1, 0, 0))
            part.bar(leg(sx, -1, n), leg(sx, 1, n), 0.14, 0.18, green)
    # The great girder lies over the wheel, from a tackle on the left to a leg of its own on the right.
    left, right = -20.6, -7.35
    for z in (-0.42, 0.42):
        part.box(((left + right) / 2, top + 0.45, hz + z), (right - left, 0.92, 0.1), green)
    for y in (0.03, 0.9):
        part.box(((left + right) / 2, top + y, hz), (right - left + 0.1, 0.1, 1.2), green)
    for i in range(10):
        x = left + 0.1 + (right - left - 0.2) * i / 9
        for z in (-0.5, 0.5):
            part.box((x, top + 0.46, hz + z), (0.14, 0.86, 0.1), green)
    for i in range(34):
        x = left + 0.3 + (right - left - 0.6) * i / 33
        for y in (0.12, 0.8):
            part.rivet((x, top + y, hz + 0.48), (0, 0, 1), 0.045, green)
    for sz in (-1, 1):
        a = lambda t: Vector((right + 0.05, ROOF + (top - ROOF) * t, hz + sz * (0.7 - 0.3 * t)))
        part.bar(a(0), a(1), 0.22, 0.26, green, (0, 0, 1))
        part.slab(right + 0.05, ROOF + 0.12, hz + sz * 0.7, 0.6, 0.14, 0.6, "harbor_iron")
    for i in range(7):
        y = lambda k: ROOF + 0.4 + k * 1.72
        spread = lambda y: 0.7 - 0.3 * (y - ROOF) / (top - ROOF)
        s = 1 if i % 2 else -1
        part.bar((right + 0.05, y(i), hz - s * spread(y(i))), (right + 0.05, y(i + 1), hz + s * spread(y(i + 1))), 0.09, 0.12, green, (1, 0, 0))
    for x, drop in ((-19.4, 5.2),):
        part.tube([(x, top - 0.45, hz - 0.3), (x, top - 0.45, hz + 0.3)], 0.42, "harbor_iron", 18, smooth=False)
        part.box((x, top - 0.2, hz), (0.2, 0.6, 0.4), green)
        for s in (-0.3, 0.3):
            part.rod((x + s, top - 0.45, hz), (x + s * 0.7, top - drop, hz), 0.028, "ink", 5)
        part.box((x, top - drop - 0.2, hz), (0.6, 0.5, 0.3), "harbor_iron")
        part.tube([(x, top - drop - 0.4, hz), (x, top - drop - 0.7, hz), (x + 0.2, top - drop - 0.95, hz), (x, top - drop - 1.12, hz), (x - 0.2, top - drop - 0.98, hz)], [0.05, 0.06, 0.07, 0.06, 0.03], "harbor_iron", 8)
    for s in (-1, 1):  # housings around the ends of the cables
        part.tube([(hx + s * 1.75, 13.05, hz + 0.3), (hx + s * 1.75, 13.05, hz + 0.75)], 0.52, "harbor_iron", 20, smooth=False)
        part.tube([(hx + s * 1.75, 13.05, hz + 0.72), (hx + s * 1.75, 13.05, hz + 0.82)], 0.26, "brass", 16, smooth=False)
        part.box((hx + s * 1.75, 13.6, hz + 0.45), (0.5, 0.8, 0.5), green)
    # ---------------- what lies on the roof
    for _ in range(74):
        x, z = rng.uniform(x0 + 1, x1 - 1), rng.uniform(z0 + 0.7, z1 - 1)
        if rng.random() < 0.6:
            x, z = rng.uniform(-19.5, -8.5), rng.uniform(-433.8, -426.5)
        if SLOT[0] - 0.2 < x < SLOT[1] + 0.2 and z < RAMP[1] + 0.3:
            continue
        leaflet(part, Vector((x, ROOF + 0.028, z)), rng, 0.2, True)
    # The low salt store towards the quay, whose corner frames the lane, and the net store across from it.
    store(part, (-13.1, -4.07, -444.2, -426.5), -13.4, "left")
    store(part, (1.05, 4.4, -444.2, -436.6), -18.0, "right")
    return part.build()


def works(part):
    """How fruit comes in and out of the house: windows in even bays, doors on every floor under a hoist, and the sign over the street.
    Each wall is drawn from its own side: `a` along it, y up and z out of it."""
    x0, x1, z0, z1 = HOUSE
    rng = random.Random(31)
    sills, tall = (-21.5, -16.2, -9.9), 3.3

    def window(a, y, lit, box=False):
        arched(part, a, y, 0, 1, 1.7, tall, "window" if lit else "glass", "cream_paint")
        if not box:
            return
        part.box((a, y + 0.12, 0.42), (1.9, 0.3, 0.32), "harbor_green")
        part.box((a, y + 0.26, 0.42), (1.8, 0.04, 0.24), "soot")
        for s in (-0.7, 0.7):
            part.bar((a + s, y - 0.3, 0.03), (a + s, y - 0.02, 0.5), 0.05, 0.05, "harbor_iron")
        for _ in range(46):
            leaflet(part, Vector((a + rng.uniform(-0.9, 0.9), y + rng.uniform(0.26, 0.62), 0.42 + rng.uniform(-0.14, 0.2))), rng, 0.27)
        for _ in range(5):
            part.blob((a + rng.uniform(-0.8, 0.8), y + rng.uniform(0.36, 0.56), 0.5 + rng.uniform(-0.06, 0.1)), (0.075, 0.07, 0.075), "orange", rings=5, sides=8)

    def leaf(a, y, wide, high, out, brace):
        """One leaf of a door: green boards, a cream brace and iron straps."""
        for i in range(4):
            part.box((a + ((i + 0.5) / 4 - 0.5) * wide, y + high / 2, out), (wide / 4 - 0.015, high, 0.06), "harbor_green")
        part.bar((a - brace * (wide / 2 - 0.1), y + 0.3, out + 0.045), (a + brace * (wide / 2 - 0.1), y + high - 0.3, out + 0.045), 0.05, 0.12, "harbor_green", (0, 0, 1))
        for up in (0.25, high - 0.25):
            part.box((a, y + up, out + 0.05), (wide - 0.06, 0.13, 0.05), "harbor_iron")

    def loading(a, y, wide, high, wide_open, base=0.0):
        """Doors for goods. Open, they lie back against the wall, and crates wait on the sill. On the street they stand clear of the plinth by `base`."""
        for s in (-1, 1):
            part.box((a + s * (wide / 2 + 0.09), y + high / 2, base / 2 + 0.08), (0.18, high, base + 0.18), "cream_paint")
            if wide_open:
                leaf(a + s * (wide * 0.75 + 0.2), y, wide / 2, high, 0.09, s)
            else:
                leaf(a + s * wide / 4, y, wide / 2 - 0.02, high, base + 0.07, s)
        part.box((a, y + high + 0.15, base / 2 + 0.1), (wide + 0.6, 0.32, base + 0.24), "granite")
        if not wide_open:
            return
        part.box((a, y + high / 2, 0.02), (wide, high, 0.03), "window")
        part.box((a, y - 0.09, 0.4), (wide + 0.3, 0.18, 0.84), "granite")
        for s in (-1, 1):
            part.bar((a + s * wide * 0.42, y - 0.75, 0.04), (a + s * wide * 0.42, y - 0.2, 0.68), 0.12, 0.12, "harbor_iron")

    def goods(a, y, k):
        """Crates on a sill, in the frame of the wall."""
        for da, up, seed in ((-0.55, 0, 3 + k), (0.42, 0, 5 + k), (-0.42, 0.62, 9 + k))[: 2 + k % 2]:
            fruit_box(part, (a + da, y + up, 0.42), seed)

    # ---------------- towards the basin: three bays between the piers, and the doors in the middle one
    part.at(x0, 0, 0, -math.pi / 2)
    lit = {(0, 1), (0, 3), (1, 0), (1, 1), (1, 3), (2, 2)}
    for row, sill in enumerate(sills):
        for k, a in enumerate((-432.4, -429.6, -419.1, -416.3)):
            # The door that people use stands here, on the street.
            if row or k != 2:
                window(a, sill, (row, k) in lit, row == 1)
    window(-424.25, sills[0], True)
    for y, wide_open in ((-17.8, True), (-11.4, False), (-4.12, True)):
        loading(-424.25, y, 2.3, 2.9, wide_open)
        if wide_open:
            goods(-424.25, y, 1 if y < -10 else 0)
    for a in (-431, -417.7):
        steel_strip(part, a, 4.6, 5, {1, 2, 4} if a < -425 else {0, 3})
    # The sign hangs over the street: a painted orange with two leaves, which needs no reading.
    a, y = -421.0, -19.2
    part.bar((a, y + 0.75, 0.2), (a, y + 0.75, 1.5), 0.06, 0.08, "harbor_iron")
    part.bar((a, y + 0.1, 0.2), (a, y + 0.7, 0.95), 0.05, 0.05, "harbor_iron")
    part.tube([(a - 0.05, y, 0.98), (a + 0.05, y, 0.98)], 0.56, "harbor_green", 24, smooth=False)
    part.tube([(a - 0.07, y, 0.98), (a + 0.07, y, 0.98)], 0.49, "cream_paint", 24, smooth=False)
    part.tube([(a - 0.09, y - 0.07, 0.98), (a + 0.09, y - 0.07, 0.98)], 0.29, "orange", 20, smooth=False)
    for s in (-1, 1):
        part.box((a, y + 0.29, 0.98 + s * 0.13), (0.18, 0.1, 0.24), "harbor_green")
        part.rod((a, y + 0.5, 0.98 + s * 0.2), (a, y + 0.75, 0.98 + s * 0.2), 0.02, "harbor_iron")

    # ---------------- towards the city: the great door of the line stays, and a door for carts stands under it
    part.at(0, 0, z1)
    columns = (-27.0, -23.25, -15.75, -12.0)
    lit = {(0, 0), (0, 2), (1, 1), (1, 3), (2, 0)}
    for row, sill in enumerate(sills):
        for k, a in enumerate(columns):
            if row < 2 or k in (0, 3):
                window(a, sill if row < 2 else -10.6, (row, k) in lit, row == 1)
    loading(-19.5, -17.8, 2.3, 2.9, True)
    goods(-19.5, -17.8, 1)
    loading(-19.5, -24, 3.2, 3.3, False, 0.15)
    awning(part, -19.5, -20.0, 5.0, 1.5)

    # ---------------- towards the sea, the long window goes on under the roof
    part.at(0, 0, z0, math.pi)
    steel_strip(part, 9.4, 4.6, 5, {1, 3})
    steel_strip(part, 24.65, 6.0, 6, {2, 3, 4})

    # ---------------- towards the open quay: fruit comes down the hoist in the far bay to carts on the street. It is stored behind the
    # louvres, where the air is cool, and sorted in the rooms above. `a` runs towards the sea.
    part.at(x1, 0, 0, math.pi / 2)
    for y, wide_open in ((-17.8, True), (-11.4, False), (-4.12, True)):
        loading(417.7, y, 2.3, 2.9, wide_open)
        if wide_open:
            goods(417.7, y, 0 if y < -10 else 1)
    loading(417.7, -24, 3.2, 3.3, False, 0.15)
    awning(part, 417.7, -20.0, 4.4, 1.5)
    for a in (424.25, 430.8):
        steel_strip(part, a, 4.6, 5, {1, 2, 4} if a < 427 else {0, 3})
    for a, lit in ((422.8, True), (425.7, False), (429.4, True), (432.2, True)):
        window(a, sills[2], lit)
    for a, lit in ((422.7, False), (425.2, True)):
        window(a, sills[1], lit)
        vent(part, a, -21.4)
    downpipe(part, 421.0, 0.1, -24)

    # ---------------- the low store on the quay keeps what is about to be shipped: a wide door for it, and air under the roof
    part.at(4.4, QUAY, -440.4, math.pi / 2)
    loading(0.7, 0, 2.2, 2.5, False, 0.1)
    vent(part, -2.3, 1.6, 1.1, 1.2)
    part.at()


def vent(part, a, y, wide=1.4, high=1.9):
    """An arched opening with slats that let the air into a fruit store and keep the rain out, in the frame of a wall."""
    r, spring = wide / 2, high - wide / 2
    arched(part, a, y, 0, 1, wide, high, "soot", "harbor_green")
    for i in range(round((high - 0.14) / 0.22)):
        up = 0.12 + i * 0.22
        half = r if up < spring else math.sqrt(r * r - (up - spring) ** 2)
        part.bar((a - half + 0.05, y + up, 0.12), (a + half - 0.05, y + up, 0.12), 0.14, 0.025, "harbor_green", (0, 0.75, 0.66))


def downpipe(part, a, top, foot):
    """Brings the rain from the roof down a pier to the street, in the frame of a wall. It stands clear of the stone bands."""
    out = 0.4
    part.tube([(a, top + 0.45, 0), (a, top + 0.42, out - 0.1)], 0.08, "harbor_iron", 8)
    part.box((a, top + 0.28, out - 0.07), (0.5, 0.34, 0.42), "harbor_iron")
    part.box((a, top + 0.48, out - 0.07), (0.58, 0.07, 0.48), "harbor_iron")
    part.tube([(a, top + 0.14, out), (a, foot + 0.45, out), (a, foot + 0.16, out + 0.28)], 0.1, "harbor_green", 12)
    y = top - 0.4
    while y > foot + 0.8:
        part.tube([(a, y - 0.07, out), (a, y + 0.07, out)], 0.14, "harbor_iron", 12, smooth=False)
        part.box((a, y, out - 0.09), (0.14, 0.08, 0.14), "harbor_iron")
        y -= 3.1


def fruit_box(part, at, seed):
    """A crate of oranges on a sill high up, with only what shows from below."""
    rng = random.Random(seed)
    x, y, z = at
    w, h, d = 0.86, 0.56, 0.56
    for k in range(3):
        up = y + 0.1 + k * 0.18
        for s in (-1, 1):
            part.box((x, up, z + s * d / 2), (w, 0.14, 0.03), "pine_board")
            part.box((x + s * w / 2, up, z), (0.03, 0.14, d), "pine_board")
    for sx in (-1, 1):
        for sz in (-1, 1):
            part.box((x + sx * w / 2, y + h / 2, z + sz * d / 2), (0.07, h, 0.07), "pine_board")
    part.box((x, y + h - 0.12, z), (w - 0.05, 0.02, d - 0.05), "soot")
    for i in range(5):
        for k in range(3):
            part.blob((x + (i - 2) * 0.16, y + h - 0.04 + rng.uniform(-0.02, 0.03), z + (k - 1) * 0.17), (0.085, 0.08, 0.085), "orange", rings=5, sides=8)
    for _ in range(4):
        leaflet(part, Vector((x + rng.uniform(-0.3, 0.3), y + h + 0.05, z + rng.uniform(-0.15, 0.15))), rng, 0.24)


def steel_strip(part, a, wide, panes, lit):
    """A length of the long steel window under the roof, as on the side that faces the city."""
    y0, y1 = -3.35, -0.95
    each = wide / panes
    for i in range(panes):
        part.box((a + (i - (panes - 1) / 2) * each, (y0 + y1) / 2, 0.03), (each, y1 - y0, 0.04), "window" if i in lit else "glass")
    for i in range(panes + 1):
        part.box((a - wide / 2 + i * each, (y0 + y1) / 2, 0.09), (0.11, y1 - y0, 0.12), "harbor_green")
    for y in (y0, (y0 + y1) / 2 + 0.1, y1):
        part.box((a, y, 0.09), (wide + 0.11, 0.13, 0.14), "harbor_green")


def awning(part, a, y, wide, out):
    """Striped canvas on two iron arms, with a short valance."""
    drop, count = 0.55, 10
    for i in range(count):
        l, r = (a + (k / count - 0.5) * wide for k in (i, i + 1))
        mat = "linen" if i % 2 else "canvas_ochre"
        top = [(l, y, 0.16), (r, y, 0.16), (r, y - drop, out), (l, y - drop, out)]
        hem = [(l, y - drop, out), (r, y - drop, out), (r, y - drop - 0.24, out + 0.02), (l, y - drop - 0.24, out + 0.02)]
        for quad in (top, hem):
            part.add(quad, [(3, 2, 1, 0)], mat)
            part.add([(p[0], p[1] - 0.012, p[2] - 0.012) for p in quad], [(0, 1, 2, 3)], mat)
    part.box((a, y + 0.03, 0.12), (wide + 0.1, 0.12, 0.18), "harbor_green")
    part.rod((a - wide / 2, y - drop, out), (a + wide / 2, y - drop, out), 0.03, "harbor_iron")
    for s in (-1, 1):
        part.rod((a + s * wide / 2, y - drop, out), (a + s * wide / 2, y - 1.35, 0.05), 0.028, "harbor_iron")


def arched(part, x, y, z, way, wide, high, pane, frame="frame"):
    """A steel window with a round head in a brick arch. It looks towards `way` along z."""
    r = wide / 2
    outline = [(-r, 0), *[(-r * math.cos(math.pi * i / 10), high - r + r * math.sin(math.pi * i / 10)) for i in range(11)], (r, 0)]
    part.add([(x + a, y + b, z + way * 0.03) for a, b in outline], [tuple(range(len(outline)))], pane)
    part.tube([(x + a, y + b, z + way * 0.06) for a, b in outline], 0.06, frame, 4, smooth=False)
    for k in (-1, 0, 1):
        part.box((x + k * wide / 4, y + high * 0.46, z + way * 0.07), (0.045, high * 0.92 - abs(k) * 0.12, 0.05), frame)
    for t in (0.26, 0.5, 0.72):
        part.box((x, y + high * t, z + way * 0.07), (wide, 0.045, 0.05), frame)
    for i in range(13):
        a = math.pi * (i + 0.5) / 13
        c = Vector((x - (r + 0.19) * math.cos(a), y + high - r + (r + 0.19) * math.sin(a), z + way * 0.06))
        d = Vector((-math.cos(a), math.sin(a), 0))
        part.bar(c - d * 0.17, c + d * 0.17, 0.19 * (r + 0.19) / 0.94, 0.16, "brick_dark", (0, 0, 1))
    part.box((x, y - 0.08, z + way * 0.12), (wide + 0.5, 0.16, 0.34), "granite")


def store(part, area, top, side):
    """A low brick store on the quay, with a slate roof."""
    x0, x1, z0, z1 = area
    foot = QUAY
    mid, wide, deep = (x0 + x1) / 2, x1 - x0, z1 - z0
    part.box((mid, (top + foot) / 2, (z0 + z1) / 2), (wide, top - foot, deep), "harbor_brick")
    part.box((mid, top - 0.02, (z0 + z1) / 2), (wide - 0.3, 0.12, deep - 0.3), "harbor_slate")
    if side == "left":
        arched(part, mid, foot + 1.6, z0 - 0.02, -1, 1.7, 2.7, "window")
        part.box((mid - 3.1, foot + 1.25, z0 - 0.06), (1.3, 2.5, 0.12), "harbor_green")
        part.box((mid - 3.1, foot + 2.6, z0 - 0.1), (1.7, 0.22, 0.2), "granite")

    # The chandler opens onto the lane. Shelves of rope and brass sit behind the counter.
    wall = x1 if side == "left" else x0
    part.at(wall, foot, (z0 + z1) / 2, turn=-math.pi / 2 if side == "left" else math.pi / 2)
    for i in range(5 if side == "left" else 2):
        x = (i - (2 if side == "left" else .5)) * 3.25
        if i == 0:
            for j in range(10):
                part.box((x + (j - 4.5) * .19, 1.29, -.17), (.182, 2.58, .16), "harbor_green")
            for y in (.39, 2.16):
                part.box((x, y, -.27), (2, .13, .05), "soot")
            part.box((x, 2.7, -.23), (2.46, .23, .5), "granite")
            for dx in (-.11, .11):
                flat_ring(part, (x + dx, 1.1, -.29), (0, 0, -1), .064, .085, .03, "buff", 10)
        else:
            arched(part, x, 1.28, -.13, -1, 2.22, 2.24, "window")
        if side == "left":
            arched(part, x, 4.84, -.03, -1, 1.92, 2.76, "window")
    if side == "right":
        part.box((1.63, 1.13, -.4), (2.58, .17, .78), "pine_board")
        for dx in (.61, 2.64):
            part.bar((dx, .35, -.1), (dx, 1.04, -.69), .1, .11, "harbor_iron")
            for i in range(5):
                flat_ring(part, (dx, 2.1, -.34 - i * .047), (0, 0, -1), .26, .36, .046, "rope", 16)
            part.rod((dx, 2.4, -.11), (dx, 2.4, -.65), .038, "harbor_iron")
        for i in range(6):
            part.tube([(.97 + i * .25, 1.2, -.55), (.97 + i * .25, 1.41, -.55)], [.1, .067], "buff", 8)
    part.at()
    if side == "right":
        arched(part, mid, 1.3 + foot, z0 - .08, -1, 2.15, 2.19, "window")
    else:
        for x in (mid - 3, mid, mid + 3):
            arched(part, x, foot + 5, z0 - .04, -1, 1.65, 2.47, "window")
        x = mid + 2.65
        part.box((x, foot + 4.4, z0 - 1), (.21, .32, 2.42), "harbor_iron")
        part.bar((x, foot + 2.57, z0), (x, foot + 4.3, z0 - 1.65), .16, .16, "harbor_iron")
        flat_ring(part, (x - .14, foot + 4.21, z0 - 2), (1, 0, 0), .08, .26, .28, "buff")
        part.rod((x, foot + 4.17, z0 - 2.18), (x, foot + 1.45, z0 - 2.18), .022, "rope")
        flat_ring(part, (x, foot + 1.36, z0 - 2.18), (1, 0, 0), .09, .12, .045, "soot")
        for j in range(3):
            cx, y = x + (j % 2) * 1.03, foot + (j // 2) * .45
            part.box((cx, y + .05, z0 - .8), (.92, .1, .61), "pine_board")
            for sign in (-1, 1):
                for h in (.16, .35):
                    part.box((cx, y + h, z0 - .8 + sign * .31), (.94, .17, .04), "pine_board")
                    part.box((cx + sign * .45, y + h, z0 - .8), (.05, .17, .61), "pine_board")
            for k in range(5):
                part.blob((cx + (k - 2) * .16, y + .37, z0 - .8), (.077, .065, .27), "zinc", rings=4, sides=6)


# ---------------------------------------------------------------- what the game lays piece by piece
QUAY = -22.0


def worn(name, seed, corner, edge, uneven, dome):
    """One stone of 1 x 1 x 1 with its worn face up. The game stretches it into setts, flags and dressed blocks, and swaps the brick for stone."""
    part = Piece(name)
    rng = random.Random(seed)
    outline = []
    for i in range(4):  # one side after the other, each with a rounded corner and an uneven run
        a = Matrix.Rotation(-i * TAU / 4, 3, "Y")
        for x, z in ((-0.5 + corner, -0.5), (-0.17, -0.5), (0.17, -0.5), (0.5 - corner, -0.5), (0.5 - corner * 0.3, -0.5 + corner * 0.3)):
            outline.append(a @ Vector((x, 0, z + rng.uniform(0, uneven if abs(x) < 0.2 else corner * 0.2))))
    sides = len(outline)
    # The three points that round a corner chip alike. They also stay close to their corner. Otherwise they pass each other and the stone folds.
    chips = [rng.uniform(0.5, 1.7) for _ in outline]
    for i in range(0, sides, 5):
        chips[i - 2] = chips[i - 1] = chips[i]
    verts = []
    for y, inward in ((-0.5, 0), (0.5 - dome - edge * 2.2, 0), (0.5 - dome - edge * 0.7, 0.35), (0.5 - dome, 1), (0.5 - dome * 0.9, 1.3), (0.5 - dome * 0.7, 6)):
        # The chips end at the bevel. Inside them the crown is even, so that no facet shows.
        verts += [p * (1 - (min(inward, 1) * k + max(inward - 1, 0)) * edge * 2) + Vector((0, y + (rng.uniform(-0.06, 0.06) * dome if inward > 1 else 0), 0)) for p, k in zip(outline, chips)]
    verts.append(Vector((rng.uniform(-0.1, 0.1), 0.5 - dome * 0.7, rng.uniform(-0.1, 0.1))))
    faces = [(k * sides + (i + 1) % sides, k * sides + i, (k + 1) * sides + i, (k + 1) * sides + (i + 1) % sides) for k in range(5) for i in range(sides)]
    faces += [(5 * sides + (i + 1) % sides, 5 * sides + i, 6 * sides) for i in range(sides)]
    part.add(verts, faces, "brick", True)
    return part.build()


def tuft():
    """Weed that hangs on a wall, which looks towards +z."""
    part = Piece("harbor_tuft")
    rng = random.Random(3)
    for _ in range(34):
        # Every strap leaves the wall, hangs, and curls at its tip.
        x, y, w = rng.uniform(-0.6, 0.6), rng.uniform(-0.1, 0.14), rng.uniform(0.012, 0.028)
        long, sway, out = rng.uniform(0.25, 0.62), rng.uniform(-0.16, 0.16), rng.uniform(0.03, 0.13)
        turn = rng.uniform(-0.7, 0.7)
        verts = []
        for k in range(5):
            f = k / 4
            half = w * (0.6, 1.0, 1.25, 1.0, 0.25)[k]
            cx, cy, cz = x + sway * f * f, y - long * f, 0.03 + out * math.sin(2.4 * f)
            verts += [(cx - half, cy, cz + half * turn), (cx + half, cy, cz - half * turn)]
        part.add(verts, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(4)], "wrack", True)
    return part.build()


def bollard():
    """A cast iron bollard with a mushroom head, bolted to a stone."""
    part = Piece("harbor_bollard")
    rng = random.Random(7)
    part.stone((0, 0.05, 0), (1.05, 0.24, 1.05), "granite", rng, 0.05)
    part.tube([(0, 0.15, 0), (0, 0.27, 0)], [0.42, 0.34], "harbor_iron", 22, smooth=False)
    part.tube([(0, 0.25, 0), (0, 0.36, 0), (0, 0.8, 0)], [0.28, 0.25, 0.24], "harbor_iron", 22)
    # Ropes keep the waist bright.
    part.tube([(0, 0.44, 0), (0, 0.5, 0), (0, 0.62, 0), (0, 0.7, 0)], [0.247, 0.252, 0.251, 0.244], "rope_worn", 22)
    cap = [(0.78, 0.26), (0.8, 0.36), (0.86, 0.405), (0.94, 0.4), (1.0, 0.34), (1.03, 0.2), (1.035, 0.02)]
    part.tube([(0, h, 0) for h, _ in cap], [q for _, q in cap], "harbor_iron", 24)
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        part.tube([(0.4 * math.cos(a), 0.15, 0.4 * math.sin(a)), (0.4 * math.cos(a), 0.29, 0.4 * math.sin(a))], 0.075, "harbor_iron", 6, smooth=False)
    return part.build()


def fruit_crate(name, seed, size, fruit):
    part = Piece(name)
    crate(part, 0, 0, 0, 0, seed, size, fruit)
    return part.build()


# ---------------------------------------------------------------- the ferry shelter
def ferry():
    """A tin shelter for those who wait for the ferry: green cast iron, a rounded roof, one lamp and a bench. Its front is at z = 0 and looks towards +z."""
    part = Piece("harbor_ferry")
    x0, x1, z0, z1 = 0.0, 3.3, -2.6, 0.0
    eave, ridge = 2.3, 3.12
    mid, half = (z0 + z1) / 2, (z1 - z0) / 2 + 0.24
    g = "harbor_green"
    cols = [x0, 0.8, x1]
    steps = 12
    arc = lambda t, grow=0.0: (mid - math.cos(math.pi * t) * (half + grow), eave + 0.1 + math.sin(math.pi * t) ** 0.8 * (ridge - eave - 0.1 + grow))
    # Curved sheets with a rolled seam over every rib.
    ribs = 10
    left, right = x0 - 0.26, x1 + 0.26
    for i in range(ribs):
        a, b = left + (right - left) * i / ribs, left + (right - left) * (i + 1) / ribs
        verts = [(x, arc(k / steps)[1], arc(k / steps)[0]) for k in range(steps + 1) for x in (a, b)]
        part.add(verts, [(2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2) for k in range(steps)], g, True)
    for i in range(ribs + 1):
        x = left + (right - left) * i / ribs
        part.tube([(x, arc(k / steps, 0.03)[1], arc(k / steps, 0.03)[0]) for k in range(steps + 1)], 0.026 if i % ribs else 0.05, g, 7)
    for t in (0.25, 0.5, 0.75):
        z, y = arc(t, 0.03)
        part.tube([(left, y, z), (right, y, z)], 0.02 if t != 0.5 else 0.035, "harbor_iron", 7)
    for x in (left, right):
        part.blob((x, ridge + 0.1, mid), (0.07, 0.07, 0.07), "harbor_iron", rings=6, sides=10)
    for z, s in ((z0 - 0.22, -1), (z1 + 0.22, 1)):
        part.box(((left + right) / 2, eave + 0.05, z), (right - left + 0.06, 0.13, 0.08), g)
        part.box(((left + right) / 2, eave + 0.13, z + s * 0.03), (right - left + 0.1, 0.035, 0.13), "harbor_iron")
    for x in (left, right):
        part.box((x, eave + 0.05, mid), (0.08, 0.13, half * 2 - 0.02), g)
        # The end of the roof is closed with sheet and upright ribs.
        gable = [(x, arc(k / steps)[1], arc(k / steps)[0]) for k in range(steps + 1)]
        part.add(gable, [tuple(range(len(gable)))], g)
        for k in (2, 4, 6, 8, 10):
            z, y = arc(k / steps)
            part.bar((x, eave + 0.1, z), (x, y, z), 0.035, 0.035, g, (1, 0, 0))
    part.box(((x0 + x1) / 2, eave + 0.09, mid), (x1 - x0, 0.03, z1 - z0), "cream_paint")

    def column(x, z):
        part.slab(x, 0.26, z, 0.24, 0.26, 0.24, g)
        part.tube([(x, 0.25, z), (x, 0.36, z)], [0.12, 0.075], g, 14)
        part.tube([(x, 0.34, z), (x, eave, z)], 0.06, g, 14)
        for y in (0.85, 1.62, 2.1):
            part.tube([(x, y - 0.03, z), (x, y + 0.03, z)], 0.088, "harbor_iron" if y > 1 else g, 14, smooth=False)

    def arch(a, b, spring=1.7, fixed="x", other=0.0):
        """A round iron arch between two columns."""
        c, r = (a + b) / 2, (b - a) / 2 - 0.04
        high = eave - 0.05 - spring
        at = lambda u, y: (u, y, other) if fixed == "x" else (other, y, u)
        path = [at(c - math.cos(math.pi * i / 14) * r, spring + math.sin(math.pi * i / 14) ** 0.75 * high) for i in range(15)]
        part.tube(path, 0.032, g, 7)
        for s in (-1, 1):  # a scroll fills the corner
            u, y = c + s * r * 0.88, eave - 0.13
            part.tube([at(u + 0.055 * math.cos(TAU * i / 12), y + 0.055 * math.sin(TAU * i / 12)) for i in range(13)], 0.015, g, 6, caps=False)

    for x in cols:
        column(x, z1)
    for x in (x0, x1):
        column(x, z0)
    for a, b in zip(cols, cols[1:]):
        arch(a, b, 1.75 if b - a < 1 else 1.55, "x", z1)
    arch(z0, z1, 1.55, "z", x0)
    arch(z0, z1, 1.55, "z", x1)

    def glazed(a, b, fixed, other, panes, low=0.86, head=1.92):
        """Boards below and the bars of small panes above."""
        c, w = (a + b) / 2, b - a
        box = lambda u, y, wide, high, thick, mat: part.box((u, y, other) if fixed == "x" else (other, y, u), (wide, high, thick) if fixed == "x" else (thick, high, wide), mat)
        box(c, low / 2, w, low, 0.05, g)
        n = round(w / 0.36)
        for i in range(n + 1):
            box(a + w * i / n, low / 2, 0.03, low, 0.08, g)
        box(c, low, w, 0.07, 0.11, g)
        box(c, 0.08, w, 0.16, 0.1, g)
        box(c, (head + eave) / 2, w, eave - head, 0.04, g)
        for i in range(panes + 1):
            box(a + w * i / panes, (low + head) / 2, 0.05 if i % 3 == 0 else 0.026, head - low, 0.05, g)
        for y in (low + (head - low) * 0.45, head):
            box(c, y, w, 0.035, 0.05, g)

    # The panes are old and dark, and catch a little of the lamp.
    part.box(((x0 + 0.8 + x1) / 2, 1.4, z0 - 0.012), (x1 - x0 - 0.8, 1.06, 0.012), "milk_glass")
    part.box((x1 + 0.012, 1.4, mid), (0.012, 1.06, z1 - z0), "milk_glass")
    glazed(x0 + 0.8, x1, "x", z0, 9)
    glazed(z0, z1, "z", x1, 6)
    for y in (0.85, 0.45):
        part.rod((x0, y, z0), (x0 + 0.8, y, z0), 0.024, g)
    # The lamp: an enamel shade on a short rod.
    lx, lz, ly = LAMP
    part.rod((lx, eave + 0.1, lz), (lx, ly + 0.15, lz), 0.016, "harbor_iron")
    part.tube([(lx, ly + 0.17, lz), (lx, ly + 0.12, lz), (lx, ly + 0.02, lz), (lx, ly, lz)], [0.04, 0.08, 0.22, 0.23], "harbor_iron", 24)
    part.blob((lx, ly - 0.07, lz), (0.13, 0.13, 0.13), "lamp", rings=8, sides=14)
    part.tube([(lx, ly + 0.02, lz), (lx, ly + 0.025, lz)], 0.2, "lamp", 20)
    # The bench: seven slats on two cast ends.
    bx, bz = 2.05, z0 + 0.55
    for i in range(4):
        part.box((bx, 0.45, bz - 0.05 + i * 0.12), (1.6, 0.04, 0.095), "pine_board")
    for i in range(3):
        part.box((bx, 0.58 + i * 0.125, bz - 0.16 - i * 0.03), (1.6, 0.1, 0.035), "pine_board")
    for x in (bx - 0.66, bx + 0.66):
        part.tube(rounded_path([(x, 0.02, bz - 0.2), (x, 0.41, bz - 0.12), (x, 0.92, bz - 0.25)], 0.08, 4), 0.026, "harbor_iron", 7)
        part.tube(rounded_path([(x, 0.02, bz + 0.36), (x, 0.41, bz + 0.3), (x, 0.41, bz - 0.12)], 0.08, 4), 0.026, "harbor_iron", 7)
    return part.build()


LAMP = (1.9, -1.3, 1.98)


# ---------------------------------------------------------------- the shore on the left
def skiff():
    part = Piece("harbor_skiff")
    for side in (-1, 1):
        def edge(t):
            return [(-3.7 + i * .5, -.4 + t * (1.1 + .003 * (i - 6)**2),
                     side * (.63 + .57 * t) * (1 - ((i - 6) / 9)**4)) for i in range(16)]
        for i in range(5):
            a, b = edge(i / 5), edge((i + 1) / 5)
            part.add(a + b, [(k, k + 1, k + 17, k + 16)[::side] for k in range(15)], "cream_paint" if i == 3 else "harbor_green")
            part.tube(b, .055 if i == 4 else .019, "pine_board" if i == 4 else "harbor_green", 5)
        for i in range(1, 15, 2):
            part.bar(edge(.36)[i], edge(1)[i], .09, .085, "pine_board")
        for i in (3, 8, 11):
            x, y, z = edge(1)[i]
            part.rod((x, y, z), (x, .48, z + side * .12), .028, "rope")
            flat_ring(part, (x, .31, z), (0, 0, side), .14, .29, .18, "soot", 14)
        part.rod((-2.8, .63, side * .76), (1.3, .64, side * .76), .037, "pine_board")
        part.box((-2.74, .63, side * .76), (.69, .05, .17), "cream_paint")
    for x in (-3.3, 3.3):
        part.box((x, .7, 0), (.51, .14, 1.91 if x < 0 else .88), "pine_board")
        part.rod((x, .74, 0), (x, .99, 0), .084, "soot")
        part.box((x, .97, 0), (.32, .06, .11), "soot")
    part.box((-3.7, .25, 0), (.11, 1.11, 1.89), "harbor_green")
    for i in range(9):
        part.box((-.42, .09, (i - 4) * .17), (6.49, .12, .163), "pine_board")
    for x in (-2.55, -.48, 1.26):
        part.box((x, .54, 0), (.38, .11, 2.03), "pine_board")
    part.box((-1.6, .45, 0), (1.1, .63, .8), "harbor_green")
    part.box((-1.6, .79, 0), (1.17, .08, .86), "cream_paint")
    for i in range(6):
        part.box((-1.94 + i * .13, .84, 0), (.064, .03, .46), "soot")
    for i in range(5):
        part.tube([(.4 + (.19 + i * .033) * math.cos(a * TAU / 16), .18 + .008 * i, .32 * math.sin(a * TAU / 16)) for a in range(17)], .021, "rope", 5)
    # A net over the stern bench, a row of corks and a tied canvas cover forward.
    for sign in (-1, 1):
        for i in range(12):
            part.tube([(-2.98 + i * .069 + sign * .18 * math.sin(j * .54), .65 - .46 * (j / 8)**2, (j - 4) * .19) for j in range(9)], .012, "soot", 4)
    for i in range(8):
        part.blob((-2.25, .65, (i - 4) * .18), (.09, .075, .071), "buff", rings=4, sides=6)
    part.blob((2.12, .52, 0), (1.06, .4, .77), "harbor_green", bumps=.08, rings=6, sides=12)
    for x in (1.76, 2.31):
        part.tube([(x, .49, -.99), (x, .94, -.22), (x, .94, .22), (x, .49, .99)], .024, "rope", 5)
    return part.build()


def sail():
    part = Piece("harbor_sail")
    part.rod((1.26, .52, 0), (1.26, 5.72, 0), .071, "pine_board")
    part.rod((-2.83, 1.34, 0), (1.26, 1.34, 0), .058, "pine_board")
    for i in range(7):
        t = i / 7
        def rib(h):
            return [(1.26 - 4 * (1 - h) * j / 8, 1.36 + 4.27 * h, .61 * (1 - h) * math.sin(j * math.pi / 8)) for j in range(9)]
        part.add(rib(t) + rib(t + .14), [(j, j + 1, j + 10, j + 9) for j in range(8)], "solar", True, [(j / 8, h) for h in (t, t + .14) for j in range(9)])
        part.tube(rib(t), .025, "buff", 4)
    for x in (-3.5, 3.6):
        part.rod((x, .79, 0), (1.26, 5.7, 0), .015, "rope")
    return part.build()


def landing(part):
    for x in (9, 21, 40, 61, 72):
        for dx in (-.33, .33):
            part.tube([(x + dx, -27.45, -456.22), (x + dx, -21.72, -456.22), (x + dx, -21.72, -455.63), (x + dx, -22, -455.63)], .049, "harbor_iron", 7)
            for y in (-23, -25, -27):
                part.rod((x + dx, y, -456.22), (x + dx, y, -455.72), .045, "harbor_iron")
        for i in range(17):
            y = -22.22 - .31 * i
            part.rod((x - .33, y, -456.22), (x + .33, y, -456.22), .036, "soot" if y < -26 else "harbor_iron")
    for x in (24, 32, 33, 41, 64, 72):
        part.box((x, -24.7, -455.98), (.34, .39, .23), "harbor_iron")
        flat_ring(part, (x, -24.88, -456.13), (0, 0, -1), .14, .19, .06, "soot", 12)
        end = x + (.7 if x in (24, 33, 64) else -.7)
        part.tube([(x + (end - x) * t, -25 - 1.2 * t - 1.45 * t * (1 - t), -456.16 - 2.84 * t) for t in [j / 10 for j in range(11)]], .038, "rope", 6)
    # Greased ways from the hard into the creek.
    for i in range(12):
        part.box((3.96, -25.05 - i * .19, -456 - i * .85), (3.5, .21, .3), "harbor_timber")
        if i % 2 == 0:
            for x in (2.95, 4.97):
                part.slab(x, -25.23 - i * .19, -456 - i * .85, .38, 2.55, .39, "harbor_timber")
    for x in (2.95, 4.97):
        part.bar((x, -24.96, -456), (x, -27.05, -465.35), .32, .22, "harbor_timber")
        part.bar((x, -24.84, -456), (x, -26.93, -465.35), .19, .03, "soot")


def shore():
    """The engine house that pumps the dock, with its steam main, and the long gangway up to the stern of the ship."""
    part = Piece("harbor_shore")
    rng = random.Random(21)
    floor = QUAY
    x0, x1, z0, z1 = -103.0, -90.0, -446.5, -433.5
    eave, ridge = -14.2, -11.0
    mid, cz = (x0 + x1) / 2, (z0 + z1) / 2
    part.box((mid, (eave + floor) / 2, cz), (x1 - x0, eave - floor, z1 - z0), "harbor_brick")
    part.box((mid, floor + 0.7, cz), (x1 - x0 + 0.3, 1.4, z1 - z0 + 0.3), "granite")
    for z in (z0, z1):
        part.add([(x0, eave, z), (x1, eave, z), (mid, ridge, z)], [(0, 1, 2)], "harbor_brick")
    slope = math.atan2(ridge - eave, (x1 - x0) / 2)
    long = math.hypot(ridge - eave, (x1 - x0) / 2) + 0.7
    for s in (-1, 1):
        part.at(mid + s * ((x1 - x0) / 4 + 0.18), (eave + ridge) / 2 + 0.02, cz, roll=-s * slope)
        part.box((0, 0.1, 0), (long, 0.16, z1 - z0 + 0.9), "harbor_slate")
        for k in range(9):
            part.box((0, 0.22, (k / 8 - 0.5) * (z1 - z0 + 0.7)), (long, 0.08, 0.07), "zinc")
        part.at()
    part.box((mid, ridge + 0.26, cz), (0.5, 0.14, z1 - z0 + 1), "zinc")
    for x in (x0 + 0.5, x1 - 0.5):
        part.box((x, (eave + floor) / 2, z1 + 0.1), (1.0, eave - floor, 0.3), "harbor_brick")
        part.box((x, (eave + floor) / 2, z0 - 0.1), (1.0, eave - floor, 0.3), "harbor_brick")
    arched(part, mid + 1.2, floor + 2.2, z1 + 0.02, 1, 2.6, 4.6, "window")
    part.box((x0 + 2.4, floor + 1.6, z1 + 0.1), (1.6, 3.2, 0.14), "harbor_green")
    # The main comes out of the hill, along the wall and down into the engine house.
    path = rounded_path([(-114.5, -17.6, -429.9), (-96.4, -17.6, -429.9), (-96.4, floor, -429.9)], 2.0, 10)
    part.main(path, 1.0, "glazed", [(-110.85, -17.6, -429.9), (-104.85, -17.6, -429.9), (-99.45, -17.6, -429.9), (-96.4, -20.55, -429.9), (-96.4, -23.55, -429.9)], 26)
    for a, b in (((-111, -17.6), (-110.7, -17.6)), ((-105, -17.6), (-104.7, -17.6)), ((-99.6, -17.6), (-99.3, -17.6)), ((-96.4, -20.4), (-96.4, -20.7)), ((-96.4, -23.4), (-96.4, -23.7))):
        part.tube([(*a, -429.9), (*b, -429.9)], 1.14, "harbor_iron", 26, smooth=False)
    for x in (-110.85, -104.85):
        part.box((x, (-18.6 + floor) / 2, -429.9), (0.5, -18.6 - floor, 1.1), "harbor_iron")
    landing(part)
    # The gangway.
    a, b = Vector(GANGWAY[0]), Vector(GANGWAY[1])
    way = (b - a)
    flat = Vector((way.x, 0, way.z)).normalized()
    side = Vector((-flat.z, 0, flat.x))
    n = round(way.length / 0.3)
    for i in range(n):
        c = a.lerp(b, (i + 0.5) / n)
        part.bar(c - side * 1.2 - Vector((0, 0.03, 0)), c + side * 1.2 - Vector((0, 0.03, 0)), 0.27, 0.06, "plank")
    for s in (-1, 1):
        o = side * s * 1.22
        part.bar(a + o - Vector((0, 0.3, 0)), b + o - Vector((0, 0.3, 0)), 0.14, 0.5, "harbor_iron")
        railing(part, [a + o, b + o], (0.52, 1), 1.12, 2.1, "harbor_iron", 0.04, 0.045, knobs=False)
    for t in (0.2, 0.42, 0.64, 0.84):
        c = a.lerp(b, t)
        top = c.y - 0.6
        for s in (-1, 1):
            o = side * s
            part.bar(c + o * 1.7 + Vector((0, HARD + 1.0 - c.y, 0)), Vector((c.x, top, c.z)) + o * 1.05, 0.42, 0.42, "harbor_timber", (1, 0, 0))
            foot = (c.x + o.x * 1.7, HARD + 1.0, c.z + o.z * 1.7)
            shoe(part, foot, size=0.8)
            # Blocks go down through the sand, which lies lower than the hard and dips in the creeks.
            rng = random.Random(int(foot[0] * 7))
            for course in range(4):
                part.stone((foot[0], HARD - 0.18 - 0.4 - course * 0.8, foot[2]), (1.9 + 0.12 * course, 0.84, 1.9 + 0.12 * course), "granite", rng, 0.08, 0.01)
        part.bar(Vector((c.x, top, c.z)) - side * 1.5, Vector((c.x, top, c.z)) + side * 1.5, 0.4, 0.4, "harbor_timber")
        if top - HARD > 5:
            braced(part, c + side * -1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) - side * 1.05, c + side * 1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) + side * 1.05, -flat, 0.42, 0.26, 0.1, 0.9)
            braced(part, c + side * -1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) - side * 1.05, c + side * 1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) + side * 1.05, flat, 0.42, 0.26, 0.1, 0.9)
    return part.build()


GANGWAY = ((-86.6, QUAY, -441.0), (-54.6, -4.75, -481.4))

MODELS = {
    "harbor-skiff": skiff, "harbor-sail": sail,
    "harbor-ship": ship, "harbor-weed": weed, "harbor-cradles": cradles, "harbor-ramp": ramp, "harbor-house": house, "harbor-ferry": ferry, "harbor-shore": shore,
    **{f"harbor-sett-{k}": lambda k=k: worn(f"harbor_sett_{k}", k, 0.07, 0.03, 0.05, 0.03) for k in (1, 2, 3)},
    **{f"harbor-flag-{k}": lambda k=k: worn(f"harbor_flag_{k}", 10 + k, 0.035, 0.014, 0.02, 0.012) for k in (1, 2, 3)},
    # The edge of the quay has been knocked by boats for as long as it has stood.
    **{f"harbor-nose-{k}": lambda k=k: worn(f"harbor_nose_{k}", 20 + k, 0.075, 0.034, 0.055, 0.03) for k in (1, 2, 3)},
    "harbor-tuft": tuft, "harbor-bollard": bollard,
    "harbor-crate-1": lambda: fruit_crate("harbor_crate_1", 2, (1.35, 0.72, 0.85), 0.11),
    "harbor-crate-2": lambda: fruit_crate("harbor_crate_2", 8, (1.0, 0.6, 0.8), 0.09),
}
