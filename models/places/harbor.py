"""The harbor: a coaster on timber cradles, the fruit house at the end of the orchard line, and the quay between them.

Everything here is written in the game's own axes: x to the right, y up and z towards the city. Apart from the ship, the models
stand where they belong, so their numbers are places on the map. The solid parts are in `game/world/places/harbor.ts` and have to match.
"""

import math
import random

from kit import PALETTE, Part, rounded_path
from mathutils import Matrix, Vector, noise

TAU = 2 * math.pi
PALETTE |= {
    "hull": "#96392a", "belly": "#4a4a42", "cream_paint": "#c9b893", "buff": "#c08a3a", "soot": "#26231f", "iron": "#6b4a38",
    "harbor_green": "#33594a", "timber": "#7d6047", "plank": "#7a5a42", "pine_board": "#96683f", "slate": "#4c505a", "wet_flag": "#77716c",
    "sett": "#6d6865", "setts_far": "#66615e", "granite": "#8b8173", "seam": "#3a3a20", "weed": "#5c5c22", "citrus_leaf": "#6f7a2c",
    "blossom_white": "#cfd0cc", "dark_stone": "#4b4742",
}
PALETTE |= {"granite_dark": "#645c4e", "granite_moss": "#6b6a3c", "sett_dark": "#605950", "wet_flag_dark": "#6a6258"}
# No two stones next to each other come from the same bed.
STONES = {"granite": ("granite", "granite", "granite", "granite_dark", "granite_dark", "granite_dark", "granite_moss"), "sett": ("sett", "sett_dark"), "wet_flag": ("wet_flag", "wet_flag_dark")}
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

    def stone(self, center, size, mat, rng, wear=0.035, tilt=0.0, bedded=False):
        """A dressed stone whose edges have worn round. One that is `bedded` shows only its top."""
        mat = rng.choice(STONES.get(mat, (mat,)))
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
        for r in (4,) if bedded else (0, 4):
            faces += [(r + i, r + 4 + i, r + 4 + (i + 1) % 4, r + (i + 1) % 4) for i in range(4)]
        return self.add(verts, faces, mat)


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
HALF, KEEL, DECK, FORE = 35.0, -22.0, -9.6, 21.7
WATERLINE = -14.7


def sheer(x):
    """The top of the plating. The forecastle stands higher than the main deck and rises towards the bow."""
    if x > FORE:
        return -6.4 + 0.85 * ((x - FORE) / (HALF - FORE)) ** 1.6
    return DECK + 0.12 + (0.5 * ((-x - 24) / 11) ** 2 if x < -24 else 0)


def skin(u, y):
    """A point on the starboard plating: `u` runs from the stem to the stern, and `y` is the height."""
    v = max(0.0, min(1.0, (y - KEEL) / 15.5))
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
    below = [KEEL + (WATERLINE - KEEL) * t for t in (0, 0.012, 0.04, 0.085, 0.15, 0.24, 0.35, 0.48, 0.62, 0.8, 1)]
    for side in (1, -1):
        flip = lambda f: f if side > 0 else f[::-1]
        point = lambda u, y: Vector((1, 1, side)) * skin(u, y)
        # A little unevenness, as in plates that have been beaten straight again.
        dent = lambda p: p + Vector((0, 0, side * 0.05 * noise.noise(Vector((p.x * 0.55, p.y * 0.8, side * 3.0)))))

        def shell(rows_at, mat):
            rows = len(rows_at(us[0]))
            verts = [dent(point(u, y)) if 0 < u < 1 else point(u, y) for u in us for y in rows_at(u)]
            faces = [flip((i * rows + j, i * rows + j + 1, (i + 1) * rows + j + 1, (i + 1) * rows + j)) for i in range(len(us) - 1) for j in range(rows - 1)]
            part.add(verts, faces, mat, True)

        shell(lambda u: below, "belly")
        shell(lambda u: [WATERLINE + (DECK + 0.12 - WATERLINE) * t for t in (0, 0.2, 0.4, 0.6, 0.8, 1)], "hull")
        # The forecastle, whose foot is the top of the plating amidships.
        fore = [u for u in us if x_at(u) >= FORE - 1e-3]
        rows = 5
        verts = [point(u, DECK + 0.12 + (sheer(x_at(u)) - DECK - 0.12) * j / (rows - 1)) for u in fore for j in range(rows)]
        part.add(verts, [flip((i * rows + j, i * rows + j + 1, (i + 1) * rows + j + 1, (i + 1) * rows + j)) for i in range(len(fore) - 1) for j in range(rows - 1)], "hull", True)

        # Seams: each strake laps over the one below, with a row of rivets on both sides of the lap.
        def seam(ys, mat, radius, rivets=True, span=(0.0, 1.0), every=0.42):
            line = [(u, ys(u)) for u in us if span[0] <= u <= span[1]]
            part.tube([point(u, y) + Vector((1, 1, side)) * outward(u, y) * radius * 0.25 for u, y in line], radius, mat, 6, caps=False)
            if not rivets:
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
        seam(lambda u: -11.9 + rise(u) * 0.75, "hull", 0.055)
        seam(lambda u: -18.1 + rise(u) * 0.9, "belly", 0.07)
        seam(lambda u: -20.2 + rise(u) * 0.8, "belly", 0.045, every=0.6)
        # The rounded rail along the top of the plating.
        part.tube([point(u, sheer(x_at(u))) for u in fore], 0.1, "hull", 8)
        part.tube([point(u, DECK + 0.12) for u in us if x_at(u) <= FORE + 1e-3], 0.09, "hull", 8, caps=False)
        # Butts: upright laps between plates, staggered from strake to strake.
        for k, (y0, y1, mat) in enumerate(((DECK - 0.4, -6.6, "hull"), (-11.8, DECK - 0.6, "hull"), (WATERLINE + 0.4, -12.0, "hull"), (-18.0, WATERLINE - 0.7, "belly"), (-20.1, -18.2, "belly"))):
            u = 0.035 + k * 0.021
            while u < 0.97:
                lift = rise(u)
                a, b = y0 + lift, min(y1 + lift, sheer(x_at(u)) - 0.1)
                if b - a > 0.6:
                    points = [point(u, a + (b - a) * j / 5) + Vector((1, 1, side)) * outward(u, a + (b - a) * j / 5) * 0.006 for j in range(6)]
                    part.tube(points, 0.022, mat, 4, caps=False)
                    if u < 0.55:
                        for j in range(int((b - a) / 0.4)):
                            y = a + 0.2 + j * 0.4
                            for du in (-0.0022, 0.0022):
                                part.rivet(point(u + du, y), Vector((1, 1, side)) * outward(u, y), 0.032, mat)
                u += rng.uniform(0.058, 0.074)
        # Weed grows along the waterline, thickest towards the bow, with white barnacles above it.
        edge = [(u, WATERLINE + 0.2 + 0.35 * rise(u)) for u in us]
        for (u0, y0), (u1, y1) in zip(edge, edge[1:]):
            length = (skin(u1, y1) - skin(u0, y0)).length
            for _ in range(int(length * (30 if side > 0 else 10))):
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
            for _ in range(int(length * (11 if side > 0 else 3))):
                t = rng.random()
                u = u0 + (u1 - u0) * t
                y = y0 + (y1 - y0) * t + 0.12 + abs(rng.gauss(0, 0.26))
                n = Vector((1, 1, side)) * outward(u, y)
                part.rivet(point(u, y) + n * 0.01, n, rng.uniform(0.025, 0.05), "blossom_white")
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
            part.add([(a, y, -wa), (b, y, -wb), (b, y, wb), (a, y, wa)], [(3, 2, 1, 0)], "plank")
        return width

    deck(DECK, -34.6, FORE, 0.05)
    deck(FORE_DECK, FORE, 34.7, 0.05)
    # The break of the forecastle: a bulkhead with a door and a ladder.
    broad = 7.2
    part.box((FORE + 0.06, (DECK + FORE_DECK) / 2, 0), (0.12, FORE_DECK - DECK, broad * 2 - 0.3), "cream_paint")
    part.box((FORE - 0.02, DECK + 1.0, -2.6), (0.1, 1.95, 0.85), "harbor_green")
    part.box((FORE, FORE_DECK, 0), (0.24, 0.14, broad * 2), "hull")
    for z in (-0.25, 0.25):
        part.bar((FORE - 0.75, DECK, 3.4 + z), (FORE - 0.05, FORE_DECK, 3.4 + z), 0.06, 0.14, "iron")
    for i in range(7):
        t = (i + 0.5) / 7
        part.slab(FORE - 0.75 + 0.7 * t, DECK + (FORE_DECK - DECK) * t, 3.4, 0.2, 0.04, 0.5, "iron")
    # Hawse pipes, with their anchors hauled in on the far side only.
    for side in (1, -1):
        u, y = 0.098, -8.35
        n = Vector((1, 1, side)) * outward(u, y)
        p = Vector((1, 1, side)) * skin(u, y)
        part.tube([p - n * 0.25, p + n * 0.16], [0.62, 0.62], "iron", 24, smooth=False)
        part.tube([p + n * 0.14, p + n * 0.165], 0.56, "ink", 24, smooth=False)
        flat_ring(part, p + n * 0.02, n, 0.52, 0.84, 0.2, "iron", 28)
        part.tube([p + n * 0.2 + (n.cross(Vector((0, 1, 0))).normalized() * math.cos(a) + n.cross(n.cross(Vector((0, 1, 0)))).normalized() * math.sin(a)) * 0.68 for a in [TAU * i / 28 for i in range(29)]], 0.14, "iron", 8, caps=False)
        for i in range(10):
            a = TAU * i / 10
            r = n.cross(Vector((0, 1, 0))).normalized() * math.cos(a) + n.cross(n.cross(Vector((0, 1, 0)))).normalized() * math.sin(a)
            part.rivet(p + n * 0.05 + r * 0.92, n, 0.045, "iron")

    # Rails. The gate on the quay side is where the ramp comes aboard.
    gate = (17.6, 21.6)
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
    railing(part, bow, (0.5, 1), 0.95, 2.0, "iron", 0.052, 0.058, knobs=True)
    for side, x0, x1 in ((1, -20.2, gate[0]), (-1, -31.5, FORE), (1, -31.5, -24.2)):
        railing(part, edge_line(side, x0, x1, raised=0.1), (0.36, 0.68, 1), 1.1, 2.1, "iron", 0.052, 0.06)
    for x in gate:
        part.slab(x, DECK + 1.35, 7.5, 0.28, 1.45, 0.24, "hull")
        for k in range(5):
            part.rivet((x, DECK + 0.1 + k * 0.28, 7.63), (0, 0, 1), 0.05, "iron")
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
    part.slab(wheel, DECK + 5.19, 0, 5.9, 0.05, 7.9, "iron")
    for z in [-2.85 + i * 0.95 for i in range(7)]:
        part.box((wheel + 2.52, DECK + 4.1, z), (0.06, 0.95, 0.68), "glass")
        part.box((wheel + 2.5, DECK + 4.1, z), (0.05, 1.08, 0.82), "iron")
    for side in (1, -1):
        for x in (-1.7, -0.6, 0.5, 1.6):
            part.box((wheel + x, DECK + 4.1, side * 3.52), (0.72, 0.95, 0.06), "glass")
            part.box((wheel + x, DECK + 4.1, side * 3.5), (0.86, 1.08, 0.05), "iron")
        for x in (-3.4, -1.6, 0.9, 3.5):
            part.tube([(house[0] + x, DECK + 1.55, side * 4.28), (house[0] + x, DECK + 1.55, side * 4.36)], 0.24, "iron", 16, smooth=False)
            part.tube([(house[0] + x, DECK + 1.55, side * 4.35), (house[0] + x, DECK + 1.55, side * 4.37)], 0.18, "window" if (x, side) == (0.9, 1) else "glass", 16, smooth=False)
        part.box((house[0] + 2.2, DECK + 1.0, side * 4.32), (0.8, 1.95, 0.08), "harbor_green")
    railing(part, [(house[0] - 4.8, DECK + 2.62, 4.4), (house[0] - 4.8, DECK + 2.62, -4.4)], (0.5, 1), 0.95, 1.8, "iron", 0.025, 0.03)
    for side in (1, -1):
        railing(part, [(wheel - 2.6, DECK + 2.62, side * 4.4), (house[0] - 4.8, DECK + 2.62, side * 4.4)], (0.5, 1), 0.95, 1.8, "iron", 0.025, 0.03)
    railing(part, [(wheel - 2.6, DECK + 5.19, -3.7), (wheel - 2.6, DECK + 5.19, 3.7), (wheel + 2.6, DECK + 5.19, 3.7), (wheel + 2.6, DECK + 5.19, -3.7), (wheel - 2.6, DECK + 5.19, -3.7)], (0.5, 1), 0.8, 1.8, "iron", 0.02, 0.025)
    # The funnel leans aft a little: buff with a black top and a ladder.
    f = house[0] - 2.9
    lean = lambda y: f - (y - DECK) * 0.045
    ring = lambda y0, y1, r, mat: part.tube([(lean(y0), y0, 0), (lean(y1), y1, 0)], r, mat, 28, smooth=True)
    ring(DECK + 2.6, DECK + 7.2, 1.28, "buff")
    ring(DECK + 7.2, DECK + 8.7, 1.3, "soot")
    for y in (DECK + 2.75, DECK + 5.0, DECK + 7.15):
        ring(y, y + 0.12, 1.36, "buff" if y < DECK + 7 else "iron")
    part.tube([(lean(DECK + 8.62), DECK + 8.62, 0), (lean(DECK + 8.78), DECK + 8.78, 0)], 1.42, "soot", 28, smooth=False)
    part.tube([(lean(DECK + 8.78), DECK + 8.79, 0), (lean(DECK + 8.8), DECK + 8.8, 0)], 1.18, "ink", 28, smooth=False)
    part.rod((f - 1.75, DECK + 2.6, 0.5), (f - 2.05, DECK + 9.0, 0.5), 0.09, "iron")
    for z in (-2.4, 2.4):  # cowl ventilators
        x = house[0] + -4.0
        part.tube(rounded_path([(x, DECK + 2.6, z), (x, DECK + 4.2, z), (x + 0.75, DECK + 4.25, z)], 0.4, 6), [0.24] * 8 + [0.42], "buff", 14, caps=False)
    part.tube([(wheel - 1.6, DECK + 5.2, 1.6), (wheel - 1.6, DECK + 8.2, 1.6)], 0.045, "iron", 6)
    part.tube(rounded_path([(wheel - 0.6, DECK + 5.2, -1.6), (wheel - 0.6, DECK + 6.4, -1.6), (wheel + 0.1, DECK + 6.4, -1.6)], 0.25, 4), 0.07, "buff", 8)

    # ---------------- the mast, held by shrouds and a forestay
    m = -9.6
    part.tube([(m, DECK, 0), (m, DECK + 9, 0), (m, DECK + 17.2, 0)], [0.3, 0.26, 0.15], "iron", 14)
    for y, r in ((DECK + 0.5, 0.42), (DECK + 9.2, 0.34), (DECK + 14.6, 0.27), (DECK + 16.4, 0.22)):
        part.tube([(m, y - 0.1, 0), (m, y + 0.1, 0)], r, "iron", 14, smooth=False)
    part.bar((m, DECK + 14.6, -0.75), (m, DECK + 14.6, 0.75), 0.09, 0.09, "iron")
    part.bar((m, DECK + 16.4, -0.45), (m, DECK + 16.4, 0.45), 0.08, 0.08, "iron")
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
    part.slab(-3.2, DECK + 0.85, 0, 7.6, 0.85, 5.0, "iron")
    for i in range(12):
        part.slab(-6.75 + i * 0.645, DECK + 0.95, 0, 0.6, 0.1, 5.2, "timber")
    part.slab(-12.6, DECK + 0.25, 0, 1.4, 0.25, 2.0, "iron")
    part.tube([(-12.6, DECK + 0.75, -0.8), (-12.6, DECK + 0.75, 0.8)], 0.42, "soot", 16)
    for z in (-0.85, 0.85):
        part.tube([(-12.6, DECK + 0.75, z - 0.05), (-12.6, DECK + 0.75, z + 0.05)], 0.62, "iron", 18, smooth=False)
    for x, z in ((12.4, 5.9), (13.3, 5.9), (-16, 5.9), (-15.2, 5.9), (12.4, -5.9), (13.3, -5.9)):
        part.tube([(x, DECK, z), (x, DECK + 0.62, z)], 0.17, "iron", 12)
        part.tube([(x, DECK + 0.6, z), (x, DECK + 0.7, z)], 0.24, "iron", 12, smooth=False)
    y = FORE_DECK
    part.slab(27.6, y + 0.3, 0, 1.6, 0.3, 3.0, "iron")
    part.tube([(27.6, y + 0.75, -1.7), (27.6, y + 0.75, 1.7)], 0.3, "soot", 14)
    for z in (-1.0, 0, 1.0):
        part.tube([(27.6, y + 0.75, z - 0.09), (27.6, y + 0.75, z + 0.09)], 0.55, "iron", 16, smooth=False)

    # The rudder and the propeller are left out under the counter: they are in the workshop.
    part.tube([(-26.2, -20.4, 0), (-27.4, -20.4, 0)], [0.5, 0.3], "belly", 14)
    crane(part)
    return part.build()


FORE_DECK = -6.6
CRANE = (7.1, -0.7)
JIB_FOOT = Vector((8.6, -5.2, -0.1))


def crane(part):
    """A slewing crane on a riveted pedestal. The jib is 20 m of lattice and points out over the bow, along +x in the game."""
    x, z = CRANE
    foot = DECK
    part.tube([(x, foot, z), (x, foot + 0.22, z)], 2.0, "soot", 32, smooth=False)
    part.tube([(x, foot + 0.2, z), (x, foot + 0.42, z)], 1.78, "soot", 32, smooth=False)
    part.tube([(x, foot + 0.4, z), (x, foot + 3.5, z)], [1.5, 1.42], "soot", 32)
    for y, r in ((1.9, 1.55), (3.35, 1.62), (3.62, 1.82), (3.9, 1.6)):
        part.tube([(x, foot + y, z), (x, foot + y + 0.22, z)], r, "soot", 32, smooth=False)
    part.tube([(x, foot + 4.05, z), (x, foot + 4.9, z)], [1.3, 1.05], "soot", 28)
    for i in range(24):
        a = TAU * i / 24
        d = Vector((math.cos(a), 0, math.sin(a)))
        for y, r in ((0.75, 1.5), (1.7, 1.48), (2.4, 1.46), (3.2, 1.44), (3.74, 1.82)):
            part.rivet(Vector((x, foot + y, z)) + d * r, d, 0.05, "soot")
        if i % 4 == 0:
            part.bar(Vector((x, foot + 0.45, z)) + d * 1.5, Vector((x, foot + 3.4, z)) + d * 1.44, 0.16, 0.05, "soot", d)
    # The jib starts at the slewing head and points along the game's +x, which is a turn of 0.38 in the frame of the ship.
    out = Vector((math.cos(0.3805), 0, math.sin(-0.3805)))
    across = Vector((-out.z, 0, out.x))
    head = Vector((x, foot + 4.7, z))
    heel, tip = head + out * 0.95 + Vector((0, 0.1, 0)), Vector(JIB_TIP)
    for s in (-1, 1):
        part.bar(head + across * s * 0.75 - out * 1.1, head + across * s * 0.75 + out * 1.3, 0.12, 0.7, "soot")
        part.bar(head + across * s * 0.6 - out * 0.9, head + across * s * 0.6 - out * 1.35 + Vector((0, 3.1, 0)), 0.14, 0.2, "soot")
        part.bar(head + across * s * 0.6 + out * 0.6, head + across * s * 0.6 - out * 1.35 + Vector((0, 3.1, 0)), 0.12, 0.16, "soot")
    drum = head - out * 1.35 + Vector((0, 3.1, 0))
    part.tube([drum - across * 0.85, drum + across * 0.85], 0.34, "iron", 18)
    for s in (-1, 1):
        part.tube([drum + across * (s * 0.8 - 0.07), drum + across * (s * 0.8 + 0.07)], 0.62, "iron", 22, smooth=False)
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
                part.bar(chord(i / bays, s, u), chord((i + 1) / bays, s, u), 0.19, 0.19, "iron", top)
    for i in range(bays):
        a, b = i / bays, (i + 1) / bays
        for s in (-1, 1):
            part.bar(chord(a, s, -1 if i % 2 else 1), chord(b, s, 1 if i % 2 else -1), 0.11, 0.11, "iron", across)
        for u in (-1, 1):
            part.bar(chord(a, -1 if i % 2 else 1, u), chord(b, 1 if i % 2 else -1, u), 0.1, 0.1, "iron", top)
        part.bar(chord(b, -1, -1), chord(b, 1, -1), 0.11, 0.11, "iron", top)
    # Hands and hooks have polished the underside of the last stretch.
    part.tube([chord(0.5, 0, -1) - top * 0.1, chord(0.97, 0, -1) - top * 0.1], 0.07, "rail", 8)
    part.tube([tip - across * 0.34, tip + across * 0.34], 0.52, "iron", 24, smooth=False)
    part.tube([tip - across * 0.36, tip + across * 0.36], 0.18, "brass", 14, smooth=False)
    for s in (-0.3, 0.3):
        part.rod(drum + across * s + Vector((0, 0.3, 0)), tip + across * s * 0.5 + Vector((0, 0.45, 0)), 0.045, "ink", 5)
        part.rod(drum + across * s * 1.5 + Vector((0, 0.3, 0)), chord(0.62, s * 2, 1), 0.04, "ink", 5)
    hook = tip + out * 0.45 + Vector((0, -7.4, 0))
    for s in (-0.16, 0.16):
        part.rod(tip + out * 0.48 + across * s, hook + across * s * 0.8, 0.04, "ink", 5)
    part.box(hook - Vector((0, 0.35, 0)), (0.42, 0.8, 0.42), "iron")
    part.tube([hook - Vector((0, 0.5, 0)) + across * -0.28, hook - Vector((0, 0.5, 0)) + across * 0.28], 0.3, "soot", 14, smooth=False)
    c = hook - Vector((0, 1.3, 0))
    part.tube([c + Vector((0, 0.55, 0)), c + Vector((0, 0.3, 0)), *[c + out * math.sin(a) * 0.3 + Vector((0, math.cos(a) * 0.3 - 0.02, 0)) for a in (0.5, 1.2, 1.9, 2.6, 3.3, 4.0, 4.6)]], [0.06, 0.07, 0.085, 0.09, 0.095, 0.095, 0.09, 0.07, 0.03], "iron", 8)


# In the frame of the ship. In the game it is (-13, 10.8, -512).
def to_ship(x, y, z):
    turn, cx, cz = -0.3805, -29.8, -514.0
    dx, dz = x - cx, z - cz
    return (dx * math.cos(turn) - dz * math.sin(turn), y, dx * math.sin(turn) + dz * math.cos(turn))


JIB_TIP = to_ship(-12.6, 10.6, -511.6)


# ---------------------------------------------------------------- timber
HARD = -26.2


def shoe(part, foot, mat="iron", size=1.25):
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


def gusset(part, center, out, wide, high, mat="iron", spin=0.0):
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
        part.bar(p + lift, q + lift, 0.22, brace, "timber", out.cross(q - p))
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
        w = next(w for w in (6.3, 5.4, 4.6, 3.8, 3.0, 2.2, 1.5, 1.1) if bottom(w) and bottom(w) < -18.2)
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
                part.box(at, size, "timber")
            y += high
            level += 1
        for side in (1, -1):
            top = rest - 0.62
            foot = HARD + 1.18
            legs = []
            for d in (-1, 1):
                p0, p1 = Vector((s + d * 2.45, foot, side * (w + 1.0))), Vector((s + d * 1.75, top, side * w))
                part.bar(p0, p1, 0.86, 0.86, "timber", (1, 0, 0))
                shoe(part, p0, size=1.2)
                legs.append((p0, p1))
            part.box((s, top + 0.02, side * w), (6.0, 0.72, 0.8), "timber")
            for d in (-1.75, 0, 1.75):
                part.box((s + d, top + 0.55, side * (w - 0.05)), (1.0, 0.5, 1.15), "timber")
            braced(part, *legs[0], *legs[1], (0, 0.14, side), 0.86, 0.42)
            for d in (-1.75, 1.75):
                gusset(part, (s + d, top + 0.02, side * (w + 0.42)), (0, 0, side), 0.8, 0.6)
            # A long beam ties both sides together under the keel, with a rake to the blocks.
        for d in (-1.75, 1.75):
            part.bar((s + d, HARD + 2.3, w + 1.5), (s + d, HARD + 2.3, -w - 1.5), 0.42, 0.5, "timber")
            for side in (1, -1):
                part.bar((s + d * 0.9, HARD + 1.2, side * 0.9), (s + d * 0.95, rest - 1.1, side * (w - 0.5)), 0.4, 0.4, "timber")
    return part.build()


# ---------------------------------------------------------------- the ramp from the roof to the ship
ROOF = 1.2
RAMP = (-14.0, -430.5, -500.2)
"""Its middle, and where it starts and ends."""
FLAT = -461.0
"""From here on it runs level, as a bridge to the ship."""
ramp_y = lambda z: ROOF + (z - RAMP[1]) * (10.77 / 30.5) if z > FLAT else -9.57
ramp_half = lambda z: 1.62 + 0.38 * min(1, (RAMP[1] - z) / (RAMP[1] - FLAT)) - 0.45 * max(0, (FLAT - z) / (FLAT - RAMP[2]))


def ramp():
    """A plank ramp on steel stringers from the roof of the fruit house, and a level bridge from its foot to the gate of the ship."""
    part = Piece("harbor_ramp")
    rng = random.Random(4)
    x, z0, z1 = RAMP
    for a, b in ((z0, FLAT), (FLAT, z1)):
        long = math.hypot(a - b, ramp_y(a) - ramp_y(b))
        tip = -math.atan2(ramp_y(a) - ramp_y(b), a - b)
        count = round(long / 0.2)
        for i in range(count):
            z = a + (b - a) * (i + 0.5) / count
            part.at(x, ramp_y(z) + rng.uniform(-0.006, 0.006), z, tip=tip + rng.uniform(-0.012, 0.012), turn=rng.uniform(-0.002, 0.002))
            part.box((rng.uniform(-0.015, 0.015), -0.035, 0), (ramp_half(z) * 2, 0.07, 0.186), "plank")
            for s in (-1, 1):
                if z > -440:
                    part.rivet((s * (ramp_half(z) - 0.16), 0.0, 0.04), (0, 1, 0), 0.014, "iron")
    part.at()
    # A steel edge where the ramp meets the flags.
    part.slab(x, ROOF + 0.02, z0 + 0.1, 3.5, 0.05, 0.3, "iron")
    for i in range(14):
        part.rivet((x - 1.55 + i * 3.1 / 13, ROOF + 0.02, z0 + 0.12), (0, 1, 0), 0.022, "iron")
    # `side` runs from -1 at the left edge to 1 at the right one.
    down = lambda z, side, dy: Vector((x + side * ramp_half(z), ramp_y(z) + dy, z))
    split = FLAT + 1.2
    for s in (-1, 1):
        for a, b in ((z0 - 4.1, FLAT), (FLAT, z1)):
            part.bar(down(a, s * 0.94, -0.24), down(b, s * 0.94, -0.24), 0.16, 0.34, "iron")
        for a, b in ((z0, FLAT), (FLAT, z1)):
            part.bar(down(a, s * 1.02, -0.05), down(b, s * 1.02, -0.05), 0.09, 0.22, "timber")
    for i in range(34):
        z = z0 - 4.3 - i * 1.95
        part.bar(down(z, -0.94, -0.24), down(z, 0.94, -0.24), 0.12, 0.2, "timber")
    # Green pipe rails that bend down into their first post, worn bright where hands take hold.
    for s in (-1, 1):
        first = z0 + 0.14
        edge = s * 0.94
        dx = edge * ramp_half(first)
        path = rounded_path([(x + dx, ROOF, first), (x + dx, ROOF + 1.27, first), down(z0 - 0.9, edge, 1.27), down(split, edge, 1.27)], 0.24, 8)
        part.tube(path, 0.085, "harbor_green", 16)
        # The inner post stands close to the first and takes the pull.
        part.box((x + dx, ROOF + 0.55, first - 0.2), (0.15, 1.16, 0.1), "harbor_green")
        part.slab(x + dx, ROOF + 0.05, first - 0.06, 0.4, 0.05, 0.46, "iron")
        for a in (-0.14, 0.14):
            for b in (-0.17, 0.17):
                part.tube([(x + dx + a, ROOF + 0.04, first - 0.06 + b), (x + dx + a, ROOF + 0.1, first - 0.06 + b)], 0.032, "iron", 6, smooth=False)
        z = z0 - 1.0
        while z > split + 0.4:
            part.bar(down(z, edge, 0), down(z, edge, 1.24), 0.055, 0.13, "harbor_green", (0, 0, 1))
            part.slab(x + edge * ramp_half(z), ramp_y(z) + 0.035, z, 0.24, 0.05, 0.26, "iron")
            z -= 1.05
        part.bar(down(split, edge, 0), down(split, edge, 1.3), 0.14, 0.14, "harbor_green", (0, 0, 1))
        # The bridge has older rails, of iron with three bars.
        railing(part, [down(FLAT, edge, 0), down(z1 + 0.05, edge, 0)], (0.36, 0.68, 1), 1.22, 1.75, "iron", 0.045, 0.055, knobs=True)

    # Trestles. The first three stand on the quay, the last in the wet between the quay and the ship.
    for z in (-446.0, -459.5, -474.0):
        top = ramp_y(z) - 0.95
        part.bar((x - 2.0, top, z), (x + 2.0, top, z), 0.5, 0.55, "timber")
        for s in (-1, 1):
            part.bar((x + s * 1.9, -22.2, z), (x + s * 1.45, top - 0.2, z), 0.55, 0.55, "timber", (0, 0, 1))
            shoe(part, (x + s * 1.9, -22.3, z), size=0.9)
        for low, high in ((0.06, 0.47), (0.52, 0.95)):
            braced(part, (x - 1.9, -22.2, z), (x - 1.45, top, z), (x + 1.9, -22.2, z), (x + 1.45, top, z), (0, 0, -1), 0.55, 0.3, low, high)
    near, far, belt = -488.8, -494.0, -20.6
    foot = HARD + 1.2
    leg = 1.08
    out = {-1: -16.1, 1: -12.5}
    for s in (-1, 1):
        px, qx = out[s], -11.1 if s > 0 else -16.6
        head = ramp_y(near) - 0.62
        part.bar((px, foot, near + 0.35), (px + s * -0.25, belt, near), leg, leg, "timber", (1, 0, 0))
        part.bar((px + s * -0.25, belt, near), (px + s * -0.45, head - 0.4, near), 0.86, 0.86, "timber", (1, 0, 0))
        part.bar((qx, foot, far - 0.35), (qx + s * -0.3, belt + 0.5, far), 0.98, 0.98, "timber", (1, 0, 0))
        shoe(part, (px, foot, near + 0.35), size=1.42)
        shoe(part, (qx, foot, far - 0.35), size=1.36)
        # A beam runs from leg to leg and on to the ship, with a cap where the short leg ends.
        a, b = Vector((px + s * -0.25, belt, near)), Vector((qx + s * -0.3, belt, far))
        along = (b - a).normalized()
        part.bar(a - along * 1.3, b + along * 1.9, 0.62, 0.66, "timber")
        part.box(b + Vector((0, 0.72, 0)), (1.25, 0.62, 1.35), "timber")
        side = along.cross(Vector((0, 1, 0))).normalized() * (1 if s < 0 else 1)
        for way in (1, -1):
            gusset(part, a + side * way * 0.55 + Vector((0, 0.1, 0)), side * way, 1.05, 0.95)
            gusset(part, b + side * way * 0.5, side * way, 0.95, 0.85)
        braced(part, (px, foot, near + 0.35), a, (qx, foot, far - 0.35), b, side, leg, 0.46, 0.14, 0.9)
        braced(part, (px, foot, near + 0.35), a, (qx, foot, far - 0.35), b, -side, leg, 0.46, 0.14, 0.9)
        gusset(part, (px + s * -0.45, head - 0.55, near + 0.44), (0, 0, 1), 0.9, 1.1)
    head = ramp_y(near) - 0.95
    part.bar((x - 2.3, head, near), (x + 2.3, head, near), 0.7, 0.62, "timber")
    part.bar((out[-1], belt - 0.1, near + 0.45), (out[1], belt - 0.1, near + 0.45), 0.4, 0.5, "timber")
    braced(part, (out[-1], foot, near), (out[-1] + 0.45, belt, near), (out[1], foot, near), (out[1] - 0.45, belt, near), (0, 0, 1), leg, 0.4, 0.12, 0.88)
    return part.build()


# ---------------------------------------------------------------- the fruit house
HOUSE = (-29.5, -6.5, -434.5, -414.0)
SLOT = (-15.85, -12.15)


def paved(part, x0, x1, z0, z1, top, size, mat, rng, gap=0.022, tilt=0.004, thick=0.12, keep=None):
    """Flags in rows across, no two of the same length."""
    deep, long = size
    z, row = z1, 0
    while z - 0.2 > z0:
        d = min(deep * rng.uniform(0.85, 1.15), z - z0)
        if z - d - z0 < deep * 0.4:
            d = z - z0
        x = x0 - (row % 2) * long * rng.uniform(0.3, 0.6)
        while x < x1 - 0.05:
            w = long * rng.uniform(0.72, 1.3)
            a, b = max(x, x0), min(x + w, x1)
            if x1 - b < long * 0.3:
                b = x1
            if b - a > 0.12 and (not keep or keep((a + b) / 2, z - d / 2)):
                part.stone(((a + b) / 2, top - thick / 2 + rng.uniform(-0.007, 0.004), z - d / 2), (b - a - gap, thick, d - gap), mat, rng, 0.03 * deep if deep < 0.6 else 0.026, tilt, True)
            x += w
            if b >= x1:
                break
        z -= d
        row += 1


def coping(part, a, b, top, deep, high, mat, rng, every=0.95, over=0.0):
    """A row of coping stones from `a` to `b`, both (x, z)."""
    a, b = Vector((a[0], 0, a[1])), Vector((b[0], 0, b[1]))
    long = (b - a).length
    count = max(1, round(long / every))
    turned = abs(b.x - a.x) < abs(b.z - a.z)
    for i in range(count):
        c = a.lerp(b, (i + 0.5) / count)
        w = long / count - 0.018
        size = (deep, high, w) if turned else (w, high, deep)
        part.stone((c.x, top - high / 2 + rng.uniform(-0.008, 0.008), c.z), size, mat, rng, 0.035, 0.004)


def masonry(part, a, b, top, foot, out, mat, rng, size=(1.15, 0.52), deep=0.34, lean=0.0):
    """A wall of dressed stones from `a` to `b`, both (x, z), that faces `out` (x, z). No two stones are the same."""
    a, b, out = Vector((a[0], 0, a[1])), Vector((b[0], 0, b[1])), Vector((out[0], 0, out[1]))
    long, way = (b - a).length, (b - a).normalized()
    y, row = top, 0
    rows = max(1, round((top - foot) / size[1]))
    high = (top - foot) / rows
    for row in range(rows):
        d = -rng.uniform(0.2, 0.7) * size[0] * (row % 2)
        while d < long:
            w = size[0] * rng.uniform(0.6, 1.35)
            p, q = max(0, d), min(long, d + w)
            if q - p > 0.1:
                c = a + way * (p + q) / 2 + Vector((0, y - high / 2, 0)) + out * (rng.uniform(-0.03, 0.03) - deep / 2 + lean * (top - y))
                hw, hh = (q - p) / 2 - 0.014, high / 2 - 0.014
                n = 0.07
                face = lambda k, e: [c + way * i * (hw - k) + Vector((0, j * (hh - k), 0)) + out * e for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                verts = face(0, deep / 2 - n) + face(n * rng.uniform(0.7, 1.4), deep / 2 + rng.uniform(-0.01, 0.03))
                part.add(verts, [(4, 5, 6, 7), *[(i, (i + 1) % 4, 4 + (i + 1) % 4, 4 + i) for i in range(4)]], rng.choice(STONES.get(mat, (mat,))))
            d += w
        y -= high


def moss(part, a, b, y, out, rng, count, drop=0.35):
    """Small clumps of weed that hang on a wall."""
    a, b, out = Vector((a[0], y, a[1])), Vector((b[0], y, b[1])), Vector((out[0], 0, out[1]))
    way = (b - a).normalized()
    for _ in range(count):
        c = a.lerp(b, rng.random()) + Vector((0, rng.gauss(0, 0.14), 0)) + out * 0.06
        s = rng.uniform(0.12, 0.3)
        hang = Vector((0, -1, 0)) + out * rng.uniform(0, 0.3) + way * rng.uniform(-0.3, 0.3)
        part.add([c - way * s, c + way * s, c + way * s + hang * drop, c - way * s + hang * drop], [(0, 1, 2, 3)], "weed", False, [(0, 0), (1, 0), (1, 1), (0, 1)])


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
                part.rivet((sx * (w / 2 - 0.1), 0.045 + slat * (k + 0.5), sz * (d / 2 + 0.017)), (0, 0, sz), 0.012, "iron")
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
    # Flags on a bed of moss. The slot for the ramp stays open.
    part.box((mid, ROOF - 0.05, (z1 + RAMP[1]) / 2), (wide - 0.5, 0.05, z1 - RAMP[1]), "seam")
    for a, b in ((x0 + 0.25, SLOT[0]), (SLOT[1], x1 - 0.25)):
        part.box(((a + b) / 2, ROOF - 0.05, (z0 + RAMP[1]) / 2), (b - a, 0.05, RAMP[1] - z0), "seam")
    paved(part, x0 + 0.3, x1 - 0.3, RAMP[1] + 0.02, z1 - 0.4, ROOF, (0.86, 1.25), "wet_flag", rng)
    for a, b in ((x0 + 0.3, SLOT[0]), (SLOT[1], x1 - 0.3)):
        paved(part, a, b, z0 + 0.3, RAMP[1] + 0.02, ROOF, (0.86, 1.25), "wet_flag", rng)
    # Parapets under coping stones towards the sea, low ones where the line comes in.
    wall = 0.72
    for a, b in ((x0, SLOT[0] - 0.02), (SLOT[1] + 0.02, x1)):
        masonry(part, (b, z0 + 0.42), (a, z0 + 0.42), ROOF + wall - 0.14, ROOF - 0.05, (0, 1), "granite", rng, (1.0, 0.32), 0.2)
        masonry(part, (a, z0), (b, z0), ROOF + wall - 0.14, ROOF - 0.6, (0, -1), "granite", rng, (1.0, 0.4), 0.2)
        coping(part, (a, z0 + 0.2), (b, z0 + 0.2), ROOF + wall, 0.54, 0.15, "granite", rng)
    for x, s in ((x0, 1), (x1, -1)):
        masonry(part, (x + s * 0.42, z0), (x + s * 0.42, z1), ROOF + wall - 0.14, ROOF - 0.05, (s, 0), "granite", rng, (1.0, 0.32), 0.2)
        coping(part, (x + s * 0.2, z0), (x + s * 0.2, z1), ROOF + wall, 0.54, 0.15, "granite", rng)
        part.box((x + s * 0.12, ROOF + wall / 2 - 0.1, (z0 + z1) / 2), (0.24, wall, z1 - z0), "brick_red")
    coping(part, (x0, z1 - 0.18), (x1, z1 - 0.18), ROOF + 0.16, 0.6, 0.42, "granite", rng, 1.1)
    for a, b in ((x0, SLOT[0]), (SLOT[1], x1)):
        moss(part, (a, z0 + 0.44), (b, z0 + 0.44), ROOF + 0.1, (0, 1), rng, 26, 0.12)
        moss(part, (a, z0 + 0.46), (b, z0 + 0.46), ROOF + wall - 0.12, (0, 1), rng, 9, 0.2)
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
    part.box((mid, (ROOF - 0.3 + foot) / 2, z1 - 0.25), (wide, ROOF - 0.3 - foot, 0.5), "brick_red")
    part.box((mid, (ROOF - 1.4 + foot) / 2, z0 + 0.25), (wide, ROOF - 1.4 - foot, 0.5), "brick_red")
    for a, b in ((x0, SLOT[0]), (SLOT[1], x1)):
        part.box(((a + b) / 2, ROOF - 0.9, z0 + 0.25), (b - a, 1.3, 0.5), "brick_red")
    for x, s in ((x0, 1), (x1, -1)):
        part.box((x + s * 0.25, (ROOF - 0.3 + foot) / 2, (z0 + z1) / 2), (0.5, ROOF - 0.3 - foot, z1 - z0 - 0.02), "brick_red")
        for z in (z0 + 0.45, z0 + 7, z1 - 7, z1 - 0.45):
            part.box((x - s * 0.1, (ROOF - 2 + foot) / 2, z), (0.3, ROOF - 2 - foot, 0.9), "brick_red")
    for y, high in ((-22.9, 1.1), (-11.6, 0.35), (-4.3, 0.3)):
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
    part.box((-18.2, -4.62, z1 + 0.2), (11.6, 0.42, 0.18), "iron")
    for x in (-22, -17):
        part.tube([(x, -4.55, z1 + 0.2), (x, -4.55, z1 + 0.42)], 0.34, "iron", 14, smooth=False)
        part.box((x, -5.2, z1 + 0.3), (0.2, 1.4, 0.08), "iron")
    part.tube(rounded_path([(-14.4, -6.3, z1 + 0.62), (-8.4, -6.3, z1 + 0.62), (-8.4, -24, z1 + 0.62)], 0.9, 8), 0.4, "ceramic", 18, caps=False)
    for a, b in (((-13.6, -6.3), (-13.4, -6.3)), ((-10.8, -6.3), (-10.6, -6.3)), ((-8.4, -9.4), (-8.4, -9.6)), ((-8.4, -16), (-8.4, -16.2))):
        part.tube([(*a, z1 + 0.62), (*b, z1 + 0.62)], 0.5, "iron", 18, smooth=False)
        part.box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z1 + 0.25), (0.2, 0.2, 0.7), "iron")
    # Windows on the sea side stand in pairs under brick arches. One room is lit.
    for x, lit in ((-26.5, False), (-22.8, True), (-9.4, False)):
        for y in (-8.2,):
            arched(part, x, y, z0 - 0.02, -1, 1.5, 2.8, "window" if lit else "pane")

    # ---------------- the gantry
    hx, hz, top = -13.0, -425.0, 13.9
    green = "harbor_green"
    legs = [(sx, sz) for sx in (-1, 1) for sz in (-1, 1)]
    leg = lambda sx, sz, t: Vector((hx + sx * (1.35 - 0.62 * t), ROOF + 0.35 + (top - ROOF - 0.35) * t, hz + sz * (1.25 - 0.6 * t)))
    for sx, sz in legs:
        part.bar(leg(sx, sz, 0), leg(sx, sz, 1), 0.3, 0.3, green, (0, 0, 1))
        part.slab(hx + sx * 1.35, ROOF + 0.38, hz + sz * 1.25, 0.82, 0.4, 0.82, green)
        part.slab(hx + sx * 1.35, ROOF + 0.1, hz + sz * 1.25, 1.0, 0.12, 1.0, "iron")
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
        part.slab(right + 0.05, ROOF + 0.12, hz + sz * 0.7, 0.6, 0.14, 0.6, "iron")
    for i in range(7):
        y = lambda k: ROOF + 0.4 + k * 1.72
        spread = lambda y: 0.7 - 0.3 * (y - ROOF) / (top - ROOF)
        s = 1 if i % 2 else -1
        part.bar((right + 0.05, y(i), hz - s * spread(y(i))), (right + 0.05, y(i + 1), hz + s * spread(y(i + 1))), 0.09, 0.12, green, (1, 0, 0))
    for x, drop in ((-19.4, 5.2),):
        part.tube([(x, top - 0.45, hz - 0.3), (x, top - 0.45, hz + 0.3)], 0.42, "iron", 18, smooth=False)
        part.box((x, top - 0.2, hz), (0.2, 0.6, 0.4), green)
        for s in (-0.3, 0.3):
            part.rod((x + s, top - 0.45, hz), (x + s * 0.7, top - drop, hz), 0.028, "ink", 5)
        part.box((x, top - drop - 0.2, hz), (0.6, 0.5, 0.3), "iron")
        part.tube([(x, top - drop - 0.4, hz), (x, top - drop - 0.7, hz), (x + 0.2, top - drop - 0.95, hz), (x, top - drop - 1.12, hz), (x - 0.2, top - drop - 0.98, hz)], [0.05, 0.06, 0.07, 0.06, 0.03], "iron", 8)
    for s in (-1, 1):  # housings around the ends of the cables
        part.tube([(hx + s * 1.75, 13.05, hz + 0.3), (hx + s * 1.75, 13.05, hz + 0.75)], 0.52, "iron", 20, smooth=False)
        part.tube([(hx + s * 1.75, 13.05, hz + 0.72), (hx + s * 1.75, 13.05, hz + 0.82)], 0.26, "brass", 16, smooth=False)
        part.box((hx + s * 1.75, 13.6, hz + 0.45), (0.5, 0.8, 0.5), green)
    # ---------------- what lies on the roof
    crate(part, -18.35, ROOF, -432.75, 0.5, 1, (1.0, 0.6, 0.8), 0.09)
    crate(part, -9.95, ROOF, -431.35, -0.18, 2, (1.35, 0.72, 0.85), 0.11)
    crate(part, -10.75, ROOF, -432.35, 0.06, 3, (0.85, 0.46, 0.7), 0.08)
    crate(part, -9.4, ROOF, -433.25, -0.05, 4, (1.15, 0.52, 0.8))
    crate(part, -9.45, ROOF + 0.52, -433.25, 0.03, 5, (1.15, 0.38, 0.75), 0.085)
    crate(part, -15.3, ROOF, -427.2, 0.12, 8, (1.15, 0.72, 0.85))
    crate(part, -27.4, ROOF, -431.4, 1.3, 9, (1.3, 0.72, 0.9))
    crate(part, -26.6, ROOF, -429.9, 1.6, 10, (1.2, 0.72, 0.9))
    for _ in range(74):
        x, z = rng.uniform(x0 + 1, x1 - 1), rng.uniform(z0 + 0.7, z1 - 1)
        if rng.random() < 0.6:
            x, z = rng.uniform(-19.5, -8.5), rng.uniform(-433.8, -426.5)
        if SLOT[0] - 0.2 < x < SLOT[1] + 0.2 and z < RAMP[1] + 0.3:
            continue
        leaflet(part, Vector((x, ROOF + 0.028, z)), rng, 0.2, True)
    # The low salt store towards the quay, whose corner frames the lane, and the net store across from it.
    store(part, (-11.6, -2.57, -479.2, -461.5), -14.6, "left", rng)
    store(part, (2.55, 5.9, -479.2, -471.6), -19.3, "right", rng)
    return part.build()


def arched(part, x, y, z, way, wide, high, pane):
    """A steel window with a round head in a brick arch. It looks towards `way` along z."""
    r = wide / 2
    outline = [(-r, 0), *[(-r * math.cos(math.pi * i / 10), high - r + r * math.sin(math.pi * i / 10)) for i in range(11)], (r, 0)]
    part.add([(x + a, y + b, z + way * 0.03) for a, b in outline], [tuple(range(len(outline)))], pane)
    part.tube([(x + a, y + b, z + way * 0.06) for a, b in outline], 0.06, "frame", 4, smooth=False)
    for k in (-1, 0, 1):
        part.box((x + k * wide / 4, y + high * 0.46, z + way * 0.07), (0.045, high * 0.92 - abs(k) * 0.12, 0.05), "frame")
    for t in (0.26, 0.5, 0.72):
        part.box((x, y + high * t, z + way * 0.07), (wide, 0.045, 0.05), "frame")
    for i in range(13):
        a = math.pi * (i + 0.5) / 13
        c = Vector((x - (r + 0.19) * math.cos(a), y + high - r + (r + 0.19) * math.sin(a), z + way * 0.06))
        d = Vector((-math.cos(a), math.sin(a), 0))
        part.bar(c - d * 0.17, c + d * 0.17, 0.19 * (r + 0.19) / 0.94, 0.16, "brick_dark", (0, 0, 1))
    part.box((x, y - 0.08, z + way * 0.12), (wide + 0.5, 0.16, 0.34), "granite")


def store(part, area, top, side, rng):
    """A low brick store on the quay, with a slate roof and a dark stone foot."""
    x0, x1, z0, z1 = area
    foot = QUAY
    mid, wide, deep = (x0 + x1) / 2, x1 - x0, z1 - z0
    part.box((mid, (top + foot) / 2, (z0 + z1) / 2), (wide, top - foot, deep), "brick_red")
    for a, b, out in (((x0, z0), (x1, z0), (0, -1)), ((x1, z0), (x1, z1), (1, 0)), ((x0, z0), (x0, z1), (-1, 0))):
        ox, oz = out
        masonry(part, (a[0] + ox * 0.05, a[1] + oz * 0.05), (b[0] + ox * 0.05, b[1] + oz * 0.05), foot + 1.18, foot, out, "dark_stone", rng, (0.85, 0.39), 0.12)
        coping(part, (a[0] + ox * 0.02, a[1] + oz * 0.02), (b[0] + ox * 0.02, b[1] + oz * 0.02), top + 0.16, 0.5, 0.24, "granite", rng)
    rise = 1.5 if side == "right" else 0
    part.box((mid, top - 0.02, (z0 + z1) / 2), (wide - 0.3, 0.12, deep - 0.3), "slate")
    # Single bricks along the corners that stand close to the eye.
    corner = x1 if side == "left" else x0
    s = 1 if side == "left" else -1
    y, row = foot + 1.18, 0
    while y < min(top, -18.4):
        for k in range(8 if side == "left" else 10):
            long = 0.235
            z = z0 + long * (k + (0.5 if row % 2 else 0)) + (0 if k or row % 2 else 0.03)
            part.stone((corner - s * 0.03, y + 0.037, z + long / 2 - 0.0), (0.1, 0.066, long - 0.012), "brick_red", rng, 0.008, 0.0)
        for k in range(2):
            part.stone((corner - s * (0.11 + 0.235 * k), y + 0.037, z0 + 0.03), (0.222, 0.066, 0.1), "brick_red", rng, 0.008, 0.0)
        y += 0.078
        row += 1
    if side == "left":
        arched(part, mid, -21.6, z0 - 0.02, -1, 1.7, 2.7, "window")
        part.box((mid - 3.1, -22.7, z0 - 0.06), (1.3, 2.5, 0.12), "harbor_green")
        part.box((mid - 3.1, -21.36, z0 - 0.1), (1.7, 0.22, 0.2), "granite")


# ---------------------------------------------------------------- the quay
EDGE = -482.5
QUAY = -23.2
SHORE = -86.0
STEPS = (-3.4, 15, 0.2, 0.36)


def bollard(part, x, y, z, size=1.0, turn=0.0):
    """A cast iron bollard with a mushroom head, bolted to a stone."""
    rng = random.Random(int(x * 7 + z * 3))
    part.at(x, y, z, turn)
    part.stone((0, 0.05 * size, 0), (1.05 * size, 0.24 * size, 1.05 * size), "granite", rng, 0.05)
    part.tube([(0, 0.15 * size, 0), (0, 0.27 * size, 0)], [0.42 * size, 0.34 * size], "iron", 22, smooth=False)
    r = 0.25 * size
    part.tube([(0, 0.25 * size, 0), (0, 0.36 * size, 0), (0, 0.8 * size, 0)], [r * 1.12, r, r * 0.97], "iron", 22)
    cap = [(0.78, 0.26), (0.8, 0.36), (0.86, 0.405), (0.94, 0.4), (1.0, 0.34), (1.03, 0.2), (1.035, 0.02)]
    part.tube([(0, h * size, 0) for h, _ in cap], [q * size for _, q in cap], "iron", 24)
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        part.tube([(0.4 * size * math.cos(a), 0.15 * size, 0.4 * size * math.sin(a)), (0.4 * size * math.cos(a), 0.29 * size, 0.4 * size * math.sin(a))], 0.075 * size, "iron", 6, smooth=False)
    part.at()


def quay():
    """The mole that carries the houses, the ferry pier, the shore on the left and the steps down to the hard."""
    part = Piece("harbor_quay")
    rng = random.Random(9)
    top, deep = QUAY, -27.6
    # Setts near the edge are stones of their own, each worn a little differently.
    part.box((1.4, top - 0.055, (EDGE - 468.5) / 2), (19.0, 0.06, -468.5 - EDGE), "seam")
    def paving(x, z):
        return not (-11.7 < x < -2.6 and z > -479.3) and not (2.5 < x < 6 and z > -479.3) and x < 10.6
    paved(part, -8.2, 10.6, EDGE + 0.5, -470.5, top, (0.31, 0.56), "sett", rng, 0.014, 0.014, 0.13, paving)
    paved(part, 4.9, 16.5, -490.4, EDGE + 0.5, top, (0.4, 0.72), "sett", rng, 0.02, 0.02, 0.13)
    part.box((10.7, top - 0.055, (EDGE - 490.7) / 2), (12, 0.06, 8.3), "seam")
    # Walls and copings: (from, to, out). The mole, then the pier and the shore.
    pier = (4.6, 75.0, -490.9, EDGE)
    runs = [((-31, EDGE), (-31, -425), (-1, 0)), ((-5.2, EDGE), (-31, EDGE), (0, -1)), ((pier[0], EDGE), (STEPS[0], EDGE), (0, -1)),
            ((pier[0], pier[2]), (pier[0], EDGE), (-1, 0)), ((pier[1], pier[2]), (pier[0], pier[2]), (0, -1)), ((11, EDGE), (pier[1], EDGE), (0, 1)), ((11, -425), (11, EDGE), (1, 0)),
            ((-31, -425), (SHORE, -425), (0, -1)), ((SHORE, -425), (SHORE, -484), (1, 0)), ((SHORE, -484), (-114, -484), (0, -1)), ((75, -425), (11, -425), (0, -1))]
    for a, b, out in runs:
        far = a[0] < -32 or a[0] > 20 or b[0] < -32 or a == (75, -425)
        masonry(part, a, b, top - 0.3, deep, out, "granite", rng, (2.0, 0.8) if far else (1.0, 0.5), 0.4)
        inner = (-out[0] * 0.3, -out[1] * 0.3)
        coping(part, (a[0] + inner[0], a[1] + inner[1]), (b[0] + inner[0], b[1] + inner[1]), top + 0.03, 0.72, 0.34, "granite", rng, 1.9 if far else 0.92)
        length = math.dist(a, b)
        moss(part, a, b, -25.9, out, rng, int(length * (2 if far else 7)), 0.5)
    # The landing and the steps, whose far side runs down under sloping stones.
    x0, count, rise, tread = STEPS
    z0, z1 = EDGE - 3.2, EDGE
    masonry(part, (x0 - 1.8, z0), (x0, z0), top - 0.3, deep, (0, -1), "granite", rng, (0.9, 0.5), 0.4)
    masonry(part, (x0 - 1.8, z1), (x0 - 1.8, z0), top - 0.3, deep, (-1, 0), "granite", rng, (0.9, 0.5), 0.4)
    part.box((x0 - 0.9, (top - 0.1 + deep) / 2, (z0 + z1) / 2), (1.7, top - 0.1 - deep, z1 - z0), "granite")
    paved(part, x0 - 1.75, x0 + 0.02, z0 + 0.05, z1 + 0.5, top, (0.5, 0.85), "sett", rng, 0.02, 0.012, 0.14)
    for i in range(count):
        y = top - rise * (i + 1)
        z = z1
        for w in ([1.35, 1.05, 0.8] if i % 2 else [0.9, 1.2, 1.1]):
            part.stone((x0 + tread * (i + 0.5), y - 0.2, z - w / 2), (tread + 0.04, 0.4, w - 0.02), "granite", rng, 0.045, 0.012)
            z -= w
        part.box((x0 + tread * (i + 0.5), (y - 0.3 + deep) / 2, (z0 + z1) / 2), (tread, y - 0.3 - deep, z1 - z0), "granite")
    slope = math.atan2(rise, tread)
    long = count * math.hypot(rise, tread) + 0.5
    for i in range(7):
        t = (i + 0.5) / 7
        part.at(x0 - 0.1 + t * (count * tread + 0.35), top + 0.2 - t * (count * rise), z0 - 0.02, roll=-slope)
        part.stone((0, 0, 0), (long / 7 - 0.02, 0.32, 0.5), "granite", rng, 0.05)
    part.at()
    for i in range(count):
        y = top + 0.05 - rise * i
        part.box((x0 + tread * (i + 0.5), (y + deep) / 2, z0 - 0.02), (tread, y - deep, 0.36), "granite")
    # The hard under the ship.
    hard(part, rng)
    for x, z, size in ((3.4, -480.5, 0.72), (7.3, -484.0, 0.7), (5.75, -489.9, 0.68), (5.05, -487.3, 0.6), (17.5, -483.3, 0.9), (30, -489.8, 0.9), (43, -489.8, 0.9), (57, -489.8, 0.9), (70, -489.8, 0.9), (-22, -481.7, 0.9), (-29.8, -440, 0.9), (-29.8, -462, 0.9), (9.9, -436, 0.9), (9.9, -458, 0.9)):
        bollard(part, x, top, z, size * 1.08, x)
    for z in range(-430, -482, -9):
        bollard(part, SHORE - 1.0, top, z, 1.1)
    for x in range(-40, -84, -11):
        bollard(part, x, top, -424, 1.1)
    for x in range(20, 74, 12):
        bollard(part, x, top, -424, 1.1)
    # Mooring rings and a rope left to dry.
    for x in (-8.4, -14.5):
        part.tube([(x + 0.2 * math.cos(TAU * i / 16), -24.2 + 0.2 * math.sin(TAU * i / 16), EDGE - 0.1) for i in range(17)], 0.032, "iron", 8, caps=False)
    return part.build()


def hard(part, rng):
    """Setts under the ship, at the level of the sand, so that carts and cradles do not sink."""
    paved(part, -58, 2.4, -522, -487.2, HARD, (1.05, 1.7), "sett", rng, 0.03, 0.012, 0.3, on_hard)


def on_hard(x, z):
    turn = -0.3805
    dx, dz = x + 29.8, z + 514.0
    along, across = dx * math.cos(turn) - dz * math.sin(turn), dx * math.sin(turn) + dz * math.cos(turn)
    ragged = 0.9 * noise.noise(Vector((x * 0.35, z * 0.35, 1)))
    return (-32.5 + ragged < along < 27.5 + ragged and -9 + ragged < across < 9.6 + ragged) or (-18.8 + ragged < x < -0.6 + ragged and z > -499 + ragged and along < 30)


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
        part.tube([(left, y, z), (right, y, z)], 0.02 if t != 0.5 else 0.035, "iron", 7)
    for x in (left, right):
        part.blob((x, ridge + 0.1, mid), (0.07, 0.07, 0.07), "iron", rings=6, sides=10)
    for z, s in ((z0 - 0.22, -1), (z1 + 0.22, 1)):
        part.box(((left + right) / 2, eave + 0.05, z), (right - left + 0.06, 0.13, 0.08), g)
        part.box(((left + right) / 2, eave + 0.13, z + s * 0.03), (right - left + 0.1, 0.035, 0.13), "iron")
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
            part.tube([(x, y - 0.03, z), (x, y + 0.03, z)], 0.088, "iron" if y > 1 else g, 14, smooth=False)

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

    glazed(x0 + 0.8, x1, "x", z0, 9)
    glazed(z0, z1, "z", x1, 6)
    for y in (0.85, 0.45):
        part.rod((x0, y, z0), (x0 + 0.8, y, z0), 0.024, g)
    # The lamp: an enamel shade on a short rod.
    lx, lz, ly = LAMP
    part.rod((lx, eave + 0.1, lz), (lx, ly + 0.15, lz), 0.016, "iron")
    part.tube([(lx, ly + 0.17, lz), (lx, ly + 0.12, lz), (lx, ly + 0.02, lz), (lx, ly, lz)], [0.04, 0.08, 0.22, 0.23], "iron", 24)
    part.blob((lx, ly - 0.01, lz), (0.09, 0.07, 0.09), "lamp", rings=8, sides=14)
    part.tube([(lx, ly + 0.02, lz), (lx, ly + 0.025, lz)], 0.2, "lamp", 20)
    # The bench: seven slats on two cast ends.
    bx, bz = 2.05, z0 + 0.55
    for i in range(4):
        part.box((bx, 0.45, bz - 0.05 + i * 0.12), (1.6, 0.04, 0.095), "pine_board")
    for i in range(3):
        part.box((bx, 0.58 + i * 0.125, bz - 0.16 - i * 0.03), (1.6, 0.1, 0.035), "pine_board")
    for x in (bx - 0.66, bx + 0.66):
        part.tube(rounded_path([(x, 0.02, bz - 0.2), (x, 0.41, bz - 0.12), (x, 0.92, bz - 0.25)], 0.08, 4), 0.026, "iron", 7)
        part.tube(rounded_path([(x, 0.02, bz + 0.36), (x, 0.41, bz + 0.3), (x, 0.41, bz - 0.12)], 0.08, 4), 0.026, "iron", 7)
    return part.build()


LAMP = (1.9, -1.3, 1.98)


# ---------------------------------------------------------------- the shore on the left
def shore():
    """The engine house that pumps the dock, with its steam main, and the long gangway up to the stern of the ship."""
    part = Piece("harbor_shore")
    rng = random.Random(21)
    floor = QUAY
    x0, x1, z0, z1 = -103.0, -90.0, -469.0, -456.0
    eave, ridge = -14.2, -11.0
    mid, cz = (x0 + x1) / 2, (z0 + z1) / 2
    part.box((mid, (eave + floor) / 2, cz), (x1 - x0, eave - floor, z1 - z0), "brick_red")
    part.box((mid, floor + 0.7, cz), (x1 - x0 + 0.3, 1.4, z1 - z0 + 0.3), "granite")
    for z in (z0, z1):
        part.add([(x0, eave, z), (x1, eave, z), (mid, ridge, z)], [(0, 1, 2)], "brick_red")
    slope = math.atan2(ridge - eave, (x1 - x0) / 2)
    long = math.hypot(ridge - eave, (x1 - x0) / 2) + 0.7
    for s in (-1, 1):
        part.at(mid + s * ((x1 - x0) / 4 + 0.18), (eave + ridge) / 2 + 0.02, cz, roll=-s * slope)
        part.box((0, 0.1, 0), (long, 0.16, z1 - z0 + 0.9), "slate")
        for k in range(9):
            part.box((0, 0.22, (k / 8 - 0.5) * (z1 - z0 + 0.7)), (long, 0.08, 0.07), "zinc")
        part.at()
    part.box((mid, ridge + 0.26, cz), (0.5, 0.14, z1 - z0 + 1), "zinc")
    for x in (x0 + 0.5, x1 - 0.5):
        part.box((x, (eave + floor) / 2, z1 + 0.1), (1.0, eave - floor, 0.3), "brick_red")
        part.box((x, (eave + floor) / 2, z0 - 0.1), (1.0, eave - floor, 0.3), "brick_red")
    arched(part, mid + 1.2, floor + 2.2, z1 + 0.02, 1, 2.6, 4.6, "window")
    part.box((x0 + 2.4, floor + 1.6, z1 + 0.1), (1.6, 3.2, 0.14), "harbor_green")
    # The main comes out of the hill, along the wall and down into the engine house.
    path = rounded_path([(-114.5, -17.6, -452.4), (-96.4, -17.6, -452.4), (-96.4, floor, -452.4)], 2.0, 10)
    part.tube(path, 1.0, "ceramic", 26, caps=False)
    for a, b in (((-111, -17.6), (-110.7, -17.6)), ((-105, -17.6), (-104.7, -17.6)), ((-99.6, -17.6), (-99.3, -17.6)), ((-96.4, -20.4), (-96.4, -20.7)), ((-96.4, -23.4), (-96.4, -23.7))):
        part.tube([(*a, -452.4), (*b, -452.4)], 1.14, "iron", 26, smooth=False)
    for x in (-110.85, -104.85):
        part.box((x, (-18.6 + floor) / 2, -452.4), (0.5, -18.6 - floor, 1.1), "iron")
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
        part.bar(a + o - Vector((0, 0.3, 0)), b + o - Vector((0, 0.3, 0)), 0.14, 0.5, "iron")
        railing(part, [a + o, b + o], (0.52, 1), 1.12, 2.1, "iron", 0.04, 0.045, knobs=False)
    for t in (0.2, 0.42, 0.64, 0.84):
        c = a.lerp(b, t)
        top = c.y - 0.6
        for s in (-1, 1):
            o = side * s
            part.bar(c + o * 1.7 + Vector((0, HARD + 1.0 - c.y, 0)), Vector((c.x, top, c.z)) + o * 1.05, 0.42, 0.42, "timber", (1, 0, 0))
            shoe(part, (c.x + o.x * 1.7, HARD + 1.0, c.z + o.z * 1.7), size=0.8)
        part.bar(Vector((c.x, top, c.z)) - side * 1.5, Vector((c.x, top, c.z)) + side * 1.5, 0.4, 0.4, "timber")
        if top - HARD > 5:
            braced(part, c + side * -1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) - side * 1.05, c + side * 1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) + side * 1.05, -flat, 0.42, 0.26, 0.1, 0.9)
            braced(part, c + side * -1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) - side * 1.05, c + side * 1.7 + Vector((0, HARD + 1 - c.y, 0)), Vector((c.x, top, c.z)) + side * 1.05, flat, 0.42, 0.26, 0.1, 0.9)
    return part.build()


GANGWAY = ((-86.6, QUAY, -474.0), (-51.4, -9.55, -514.6))

MODELS = {"harbor-ship": ship, "harbor-cradles": cradles, "harbor-ramp": ramp, "harbor-house": house, "harbor-quay": quay, "harbor-ferry": ferry, "harbor-shore": shore}
