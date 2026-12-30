"""What hangs from the arches under the decks and ties them together: the brick front of the workshops with its hangers and girder,
the ring in the light well's shaft, and the ties of the Lift Court's half arches. The solid parts are in `game/world/shapes.ts` and have to match.

Fronts face -y with their middle at x = 0."""

import math

import kit
from kit import Part
from mathutils import Vector
from places.first_deck_lifts import plate, prism, strip
from train import lathe

GREEN, PALE, IRON, CAST = "riveted_green", "riveted_pale", "riveted_iron", "cast_iron"
kit.PALETTE |= {GREEN: "#33483b", PALE: "#8d9a88", IRON: "#34312e"}

BAY, TALL = 3.6, 10.7


def front(u, z, d):
    return (u, -d, z)


# ---------------------------------------------------------------- riveted plates
def sheet(p, a, b, across, rows, mat, along=0.0):
    """A flat face from `a` to `b`, as wide as `across`. `rows` lie that many meters from its first edge. The shader draws the rivets:
    the first texture coordinate runs along a row in meters, and the second is the distance to the nearest one, or 9 without any."""
    a, b, across = Vector(a), Vector(b), Vector(across)
    wide, way, long = across.length, across.normalized(), (b - a).length
    cuts = [0, *[(r + s) / 2 for r, s in zip(rows, rows[1:])], wide] if rows else [0, wide]
    for i, (low, high) in enumerate(zip(cuts, cuts[1:])):
        near = [low - rows[i], high - rows[i]] if rows else [9, 9]
        p.add([a + way * low, b + way * low, b + way * high, a + way * high], [(0, 1, 2, 3)], mat, uvs=[(along, near[0]), (along + long, near[0]), (along + long, near[1]), (along, near[1])])


def flat(p, f, u0, u1, z0, z1, d0, d1, mat, rows=(), upright=False):
    """A plate on a wall with rivets on its face. They run along it, or up it when it stands `upright`."""
    if upright:
        sheet(p, f(u1, z0, d1), f(u1, z1, d1), Vector(f(u0, z0, d1)) - Vector(f(u1, z0, d1)), rows, mat)
    else:
        sheet(p, f(u0, z0, d1), f(u1, z0, d1), Vector(f(u0, z1, d1)) - Vector(f(u0, z0, d1)), rows, mat)
    for a, b, c, d in (((u0, z0), (u0, z1), d0, d1), ((u1, z1), (u1, z0), d0, d1), ((u1, z0), (u0, z0), d0, d1), ((u0, z1), (u1, z1), d0, d1)):
        p.add([f(*a, c), f(*b, c), f(*b, d), f(*a, d)], [(0, 1, 2, 3)], mat, uvs=[(0, 9)] * 4)


def bolt(p, at, out, r=0.045, high=0.05, mat=IRON):
    """A nut on its washer."""
    at, out = Vector(at), Vector(out).normalized()
    lathe(p, at, out, [(0, r * 1.5), (high * 0.2, r * 1.5), (high * 0.2, r), (high, r), (high, 0)], mat, 6, False)


# ---------------------------------------------------------------- the brick front
def bow(c, wide, spring, rise, n=8):
    """The head of an opening: a shallow arch of bricks, or a level line where it has no rise."""
    return [(c - wide / 2 + wide * i / n, spring + rise * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)] if rise else [(c - wide / 2, spring), (c + wide / 2, spring)]


def pierced(p, u0, u1, top, holes, d, deep):
    """A brick wall with holes over each other: their middle, width, foot, spring and rise. Their sides go `deep` into it."""
    lines = [(z0, bow(c, w, z1, rise)) for c, w, z0, z1, rise in holes]
    cuts = sorted({u0, u1, *[round(u, 5) for _, line in lines for u, _ in line]})

    def head(line, u):
        for (ua, za), (ub, zb) in zip(line, line[1:]):
            if ua - 1e-4 <= u <= ub + 1e-4:
                return za + (zb - za) * (u - ua) / (ub - ua)

    for a, b in zip(cuts, cuts[1:]):
        low = (0, 0)
        for foot, line in sorted(lines):
            if line[0][0] - 1e-4 <= a and b <= line[-1][0] + 1e-4:
                p.add([front(a, low[0], d), front(b, low[1], d), front(b, foot, d), front(a, foot, d)], [(0, 1, 2, 3)], "brick")
                low = (head(line, a), head(line, b))
        p.add([front(a, low[0], d), front(b, low[1], d), front(b, top, d), front(a, top, d)], [(0, 1, 2, 3)], "brick")
    for foot, line in lines:
        rim = [(line[0][0], foot), *line, (line[-1][0], foot)]
        for (ua, za), (ub, zb) in zip(rim, rim[1:] + rim[:1]):
            p.add([front(ua, za, d), front(ub, zb, d), front(ub, zb, d - deep), front(ua, za, d - deep)], [(0, 1, 2, 3)], "brick")


def soldiers(p, c, wide, spring, rise, d):
    """Bricks on end over an arched head."""
    count = round(wide / 0.085)
    for i in range(-2, count + 2):
        u = c - wide / 2 + wide * (i + 0.5) / count
        t = min(1, max(-1, (u - c) / wide * 2))
        z, lean = spring + rise * (1 - t * t) + 0.005, 0.32 * t
        half = wide / count / 2 - 0.005
        prism(p, front, [(u - half, z), (u + half, z), (u + half + lean * 0.24, z + 0.24), (u - half + lean * 0.24, z + 0.24)], d - 0.03, d + 0.03 + 0.006 * (i % 3), "voussoir")


def window(p, c, wide, foot, spring, rise, d, glass):
    """An iron window in its opening."""
    line = bow(c, wide, spring, rise)
    p.add([front(u, z, d) for u, z in [(c - wide / 2, foot), *line, (c + wide / 2, foot)]], [tuple(range(len(line) + 2))], glass)
    for a, b in zip(line, line[1:]):
        strip(p, front, a, b, 0.1, d, d + 0.06, "steel")
    for u in (c - wide / 2 + 0.025, c + wide / 2 - 0.025):
        plate(p, front, u - 0.03, u + 0.03, foot, spring, d, d + 0.06, "steel")
    plate(p, front, c - wide / 2, c + wide / 2, foot, foot + 0.06, d, d + 0.06, "steel")
    across, up = round(wide / 0.42), round((spring + rise - foot) / 0.52)
    for i in range(1, across):
        u = c - wide / 2 + wide * i / across
        plate(p, front, u - 0.017, u + 0.017, foot, spring + rise * (1 - (2 * i / across - 1) ** 2), d, d + 0.04, "steel")
    for i in range(1, up):
        z = foot + (spring + rise - foot) * i / up
        plate(p, front, c - wide / 2, c + wide / 2, z - 0.017, z + 0.017, d, d + 0.036, "steel")


def lintel(p, c, wide, z, high, out, d):
    plate(p, front, c - wide / 2, c + wide / 2, z, z + high, d - 0.05, d + out, "limestone")


def bay(name, door=False):
    """The front of the workshops from one pair of hangers to the next, with a pier of brick at both sides. Its back is open."""
    p = Part(name)
    PANEL, GLASS = -0.08, -0.22
    side = BAY / 2 - 0.42
    upper = (0, 1.9, 7.15, 8.3, 0.3)
    holes = [(0, 1.15, 0.02, 2.2, 0.16), (0, 1.9, 4.55, 6.15, 0), upper] if door else [(0, 1.95, 1.05, 4.05, 0), upper]
    pierced(p, -side, side, TALL, holes, PANEL, 0.14)
    for s in (-1, 1):
        a, b = sorted((s * side, s * BAY / 2))
        plate(p, front, a, b, 0, TALL, -0.2, 0, "brick")
    # The brick steps out again under the deck.
    for k in range(3):
        plate(p, front, -side, side, TALL - 0.62 + k * 0.08, TALL, PANEL, PANEL + (k + 1) * 0.026, "brick")
    soldiers(p, 0, 1.9, 8.3, 0.3, PANEL)
    lintel(p, 0, 2.2, 7.0, 0.15, 0.1, PANEL)
    window(p, 0, 1.9, 7.15, 8.3, 0.3, GLASS, "sooty_glass")
    if not door:
        window(p, 0, 1.95, 1.05, 4.05, 0, GLASS, "window")
        lintel(p, 0, 2.3, 4.05, 0.3, 0.03, PANEL)
        lintel(p, 0, 2.2, 0.9, 0.15, 0.1, PANEL)
        return p.build()
    # A door of boards onto the gallery, a lamp over it, and the hatch where goods come in from a rope.
    soldiers(p, 0, 1.15, 2.2, 0.16, PANEL)
    line = bow(0, 1.15, 2.2, 0.16)
    prism(p, front, [(-0.575, 0.02), (0.575, 0.02), *line[::-1]], GLASS, GLASS + 0.05, "deck_green")
    for i in range(1, 7):
        u = -0.575 + 1.15 * i / 7
        plate(p, front, u - 0.008, u + 0.008, 0.05, 2.2, GLASS, GLASS + 0.062, "steel")
    for z in (0.35, 1.75):
        plate(p, front, -0.5, 0.42, z, z + 0.07, GLASS, GLASS + 0.075, IRON)
    lathe(p, Vector(front(0.44, 1.08, GLASS + 0.05)), Vector((0, -1, 0)), [(0, 0.018), (0.05, 0.018), (0.05, 0.036), (0.08, 0.03), (0.085, 0)], "brass", 8)
    plate(p, front, -0.95, 0.95, 4.55, 6.15, GLASS, GLASS + 0.05, "deck_green")
    for u in [-0.95 + 0.19 * i for i in range(1, 10)]:
        plate(p, front, u - 0.007, u + 0.007, 4.55, 6.15, GLASS, GLASS + 0.058, "steel")
    for s in (-1, 1):
        for z in (4.85, 5.75):
            plate(p, front, *sorted((s * 0.93, s * 0.3)), z, z + 0.08, GLASS, GLASS + 0.075, IRON)
    lintel(p, 0, 2.2, 6.15, 0.26, 0.03, PANEL)
    lintel(p, 0, 2.1, 4.4, 0.15, 0.1, PANEL)
    p.tube([front(0.12, 3.35, PANEL), front(0.12, 3.62, 0.12), front(0.08, 3.68, 0.3), front(0, 3.6, 0.42), front(0, 3.42, 0.44)], 0.018, "steel", 7)
    lathe(p, Vector(front(0, 3.46, 0.44)), Vector((0, 0, -1)), [(0, 0.05), (0.06, 0.06), (0.16, 0.24), (0.17, 0.24), (0.1, 0.05)], "steel", 14)
    p.blob(front(0, 3.31, 0.44), (0.06, 0.06, 0.07), "lamp", rings=5, sides=8)
    return p.build()


# ---------------------------------------------------------------- the hangers and the girder
BAR, APART, PALER = 0.17, 0.16, 8.66


def pin(p, z, d, mat=IRON):
    """The round pin that a pair of bars hangs on, in its collar."""
    out = Vector((0, -1, 0))
    lathe(p, Vector(front(0, z, d)), out, [(0, 0.15), (0.035, 0.15), (0.035, 0.105)], IRON, 12)
    lathe(p, Vector(front(0, z, d)), out, [(0.035, 0.105), (0.1, 0.1), (0.12, 0.075), (0.12, 0)], mat, 12)


def cut_plate(p, z0, z1, wide, d0, d1, mat=GREEN, cut=0.12):
    """An upright plate with its corners cut off, riveted along both sides."""
    half = wide / 2
    prism(p, front, [(-half + cut, z0), (half - cut, z0), (half, z0 + cut), (half, z1 - cut), (half - cut, z1), (-half + cut, z1), (-half, z1 - cut), (-half, z0 + cut)], d0, d1, mat)
    for s in (-1, 1):
        for k in range(round((z1 - z0 - 2 * cut) / 0.14) + 1):
            lathe(p, Vector(front(s * (half - 0.07), z0 + cut + 0.02 + k * 0.14, d1)), Vector((0, -1, 0)), [(0, 0.03), (0.014, 0.022), (0.02, 0)], mat, 6)


def hanger():
    """A pair of flat bars from a plate cast into the deck, down to the pin on the edge of the gallery. The gallery's floor is at z = 0 and its edge at y = 0."""
    p = Part("deck-hanger")
    top = TALL
    # Down to the first strap the paint is paler, because the fittings hang in the shade of the deck.
    plate(p, front, -0.48, 0.48, top - 0.045, top, -0.28, 0.36, PALE)
    for u in (-0.4, 0.4):
        for d in (-0.2, 0.28):
            bolt(p, front(u, top - 0.045, d), (0, 0, -1))
    # Two lugs stand down from it, and the bars hang between them on a pin.
    cut_plate(p, top - 0.72, top - 0.04, 0.6, 0.065, 0.095, PALE)
    cut_plate(p, top - 0.72, top - 0.04, 0.6, 0.14, 0.17, PALE)
    pin(p, top - 0.4, 0.17, PALE)
    for s in (-1, 1):
        u0, u1 = s * APART - BAR / 2, s * APART + BAR / 2
        for z0, z1, mat in ((-0.1, PALER, GREEN), (PALER, top - 0.1, PALE)):
            flat(p, front, u0, u1, z0, z1, 0.1, 0.135, mat, [BAR / 2], True)
            sheet(p, front(u0, z0, 0.1), front(u0, z1, 0.1), (BAR, 0, 0), [BAR / 2], mat)
    # Straps keep the two bars together.
    for z in (3.2, 6.0, PALER - 0.06):
        plate(p, front, -0.27, 0.27, z, z + 0.12, 0.09, 0.147, PALE if z > 8 else GREEN)
    cut_plate(p, -0.62, 0.3, 0.66, 0.135, 0.175)
    pin(p, -0.2, 0.175)
    return p.build()


def girder(name, long, bracket=True):
    """What carries the wall and the gallery: a channel along the edge, and a deep plate girder behind and below it. The floor is at z = 0 and the edge at y = 0."""
    p = Part(name)
    half = long / 2
    # The channel.
    flat(p, front, -half, half, -0.46, 0.02, -0.1, 0.03, GREEN, [0.09, 0.39])
    plate(p, front, -half, half, 0.0, 0.045, -0.12, 0.085, GREEN)
    plate(p, front, -half, half, -0.49, -0.445, -0.12, 0.085, GREEN)
    # The girder, with an angle along its top and bottom.
    back = -0.68
    flat(p, front, -half, half, -2.3, -0.5, back - 0.1, back, GREEN, [])
    for z0, z1 in ((-0.65, -0.5), (-2.27, -2.12)):
        flat(p, front, -half, half, z0, z1, back, back + 0.02, GREEN, [0.075])
    plate(p, front, -half, half, -2.3, -2.265, back - 0.3, back + 0.17, GREEN)
    plate(p, front, -half, half, -0.5, -0.46, back - 0.3, back + 0.62, GREEN)
    for u in ([-long / 4 - 0.45, long / 4 + 0.45] if bracket else [-half + 0.05, 0, half - 0.05]):
        flat(p, front, u - 0.06, u + 0.06, -2.12, -0.65, back, back + 0.02, GREEN, [0.06], True)
        plate(p, front, u - 0.012, u + 0.012, -2.265, -0.5, back, back + 0.13, GREEN)
    if bracket:
        # Two curved knees under the pin bring its load back to the girder.
        for u in (-0.2, 0.2):
            curve = [(back + 0.02 + 0.6 * (1 - math.cos(a)), -1.95 + 1.42 * math.sin(a)) for a in [math.pi / 2 * i / 7 for i in range(8)]]
            for (da, za), (db, zb) in zip(curve, curve[1:]):
                long = math.hypot(db - da, zb - za)
                d, z = -(zb - za) / long * 0.13, (db - da) / long * 0.13
                p.add([front(u + s * 0.045, *at) for s in (-1, 1) for at in ((za, da), (zb, db), (zb + z, db + d), (za + z, da + d))],
                      [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (3, 2, 6, 7)], GREEN)
    return p.build()


# ---------------------------------------------------------------- the ring in the shaft
RING, DEEP, FLANGE = 7.75, 0.5, 0.4


def ring_quarter():
    """A quarter of the ring, with its middle at the origin: a round girder of plates and angles, spliced at both ends and halfway."""
    p = Part("shaft-ring")
    STEPS = 16

    def band(a0, a1, r0, z0, r1, z1, near, out, steps=STEPS):
        """A strip around the ring between two of its edges, smooth along the curve."""
        verts, uvs, faces = [], [], []
        for i in range(steps + 1):
            a = a0 + (a1 - a0) * i / steps
            for r, z, n in ((r0, z0, near[0]), (r1, z1, near[1])):
                verts.append((r * math.cos(a), r * math.sin(a), z))
                uvs.append((RING * (a - a0), n))
        for i in range(steps):
            k = 2 * i
            faces.append((k, k + 2, k + 3, k + 1) if out > 0 else (k, k + 1, k + 3, k + 2))
        p.add(verts, faces, IRON, True, uvs)

    def section(a0, a1, r0, r1, z0, z1, steps=STEPS, rows=()):
        """A plate bent around the ring, with rivets on both of its faces."""
        cuts = [z0, *[(a + b) / 2 for a, b in zip(rows, rows[1:])], z1] if rows else [z0, z1]
        for r, way in ((r1, 1), (r0, -1)):
            for i, (low, high) in enumerate(zip(cuts, cuts[1:])):
                band(a0, a1, r, low, r, high, (low - rows[i], high - rows[i]) if rows else (9, 9), way, steps)
        band(a0, a1, r0, z1, r1, z1, (9, 9), -1, steps)
        band(a0, a1, r0, z0, r1, z0, (9, 9), 1, steps)

    whole, half = math.pi / 2, DEEP / 2
    section(0, whole, RING - 0.02, RING + 0.02, -half, half)
    for s in (-1, 1):
        z0, z1 = sorted((s * half, s * (half - 0.04)))
        section(0, whole, RING - FLANGE / 2, RING + FLANGE / 2, z0, z1)
        # An angle on both sides ties the flange to the web.
        z0, z1 = sorted((s * (half - 0.04), s * (half - 0.14)))
        section(0, whole, RING - 0.035, RING + 0.035, z0, z1, rows=[(z0 + z1) / 2])
    for middle in (0.035, whole / 2, whole - 0.035):
        wide = 0.045 if middle in (0.035, whole - 0.035) else 0.05
        lo, hi = max(0, middle - wide), min(whole, middle + wide)
        section(lo, hi, RING - 0.06, RING + 0.06, -half + 0.04, half - 0.04, 2, [-0.13, -0.045, 0.045, 0.13])
        section(lo, hi, RING - FLANGE / 2 + 0.03, RING + FLANGE / 2 - 0.03, half, half + 0.018, 2)
        section(lo, hi, RING - FLANGE / 2 + 0.03, RING + FLANGE / 2 - 0.03, -half - 0.018, -half, 2)
    # Stiffeners stand between the flanges.
    for i in range(1, 12):
        a = whole * i / 12
        if i == 6:
            continue
        for r0, r1 in ((RING - FLANGE / 2 + 0.03, RING), (RING, RING + FLANGE / 2 - 0.03)):
            way, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)) * 0.012
            corners = [way * r + Vector((0, 0, z)) for r, z in ((r0, -half + 0.04), (r1, -half + 0.04), (r1, half - 0.04), (r0, half - 0.04))]
            p.add([c + side for c in corners] + [c - side for c in corners], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 3, 7, 4), (1, 5, 6, 2)], IRON, uvs=[(0, 9)] * 8)
    return p.build()


def strut(name, x, y):
    """A strut of the ring. The origin is on the wall, which faces -x, and the strut ends at the ring, at (x, y)."""
    p = Part(name)
    end = Vector((x, y, 0))
    way = end.normalized()
    side, up = Vector((-way.y, way.x, 0)), Vector((0, 0, 1))
    foot = way * (0.05 / -way.x)
    for s in (-1, 1):
        # Flanges above and below, and the web with its rivets between them.
        for z0, z1 in ((s * 0.17, s * 0.2),):
            low, high = sorted((z0, z1))
            corners = [a + side * k + up * z for z in (low, high) for a, k in ((foot, -0.13), (end, -0.13), (end, 0.13), (foot, 0.13))]
            p.add(corners, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6)], IRON, uvs=[(0, 9)] * 8)
        sheet(p, foot + side * s * 0.02 - up * 0.17, end + side * s * 0.02 - up * 0.17, up * 0.34, [0.05, 0.29], IRON)
    # The plate on the wall, with a gusset over and under the strut and a bolt in every corner.
    wall = lambda u, z, d: (-d, u, z)
    lean = -0.05 * y / x
    flat(p, wall, lean - 0.42, lean + 0.42, -0.5, 0.5, 0, 0.05, IRON)
    for u in (-0.32, 0.32):
        for z in (-0.4, 0, 0.4):
            bolt(p, wall(lean + u, z, 0.05), (-1, 0, 0), 0.05, 0.075)
    for s in (-1, 1):
        reach = way * 0.5
        a, b, c = foot + up * s * 0.2, foot + reach + up * s * 0.2, foot + up * s * 0.46
        p.add([v + side * k for k in (-0.015, 0.015) for v in (a, b, c)], [(0, 1, 2), (5, 4, 3), (1, 4, 5, 2)], IRON, uvs=[(0, 9)] * 6)
    # A plate clasps the ring.
    for z in (-0.27, 0.27):
        corners = [end + way * a + side * k + up * (z + t) for t in (-0.015, 0.015) for a, k in ((-0.35, -0.2), (0.2, -0.2), (0.2, 0.2), (-0.35, 0.2))]
        p.add(corners, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], IRON, uvs=[(0, 9)] * 8)
    return p.build()


# ---------------------------------------------------------------- the ties of the half arches
def tie_bar():
    """Two meters of the two flat bars, one above the other, with a clamp around both. They lie against a wall at y = 0, with their middle at z = 0."""
    p = Part("tie-bar")
    for z in (-0.3, 0.3):
        flat(p, front, -1, 1, z - 0.13, z + 0.13, 0.03, 0.07, GREEN, [0.045, 0.215])
    plate(p, front, -0.09, 0.09, -0.5, 0.5, 0, 0.03, GREEN)
    plate(p, front, -0.08, 0.08, -0.52, 0.52, 0.07, 0.095, GREEN)
    for z in (-0.475, 0, 0.475):
        bolt(p, front(0, z, 0.095), (0, -1, 0), 0.032, 0.04)
    return p.build()


def tie_end():
    """The plate in a corner that the two bars of a tie bear against. The corner is at x = 0, and the bars come toward it along the wall there."""
    p = Part("tie-end")
    plate(p, front, 0, 0.36, -0.58, 0.58, 0, 0.05, GREEN)
    for z in (-0.3, 0.3):
        # A shoe holds the end of each bar.
        plate(p, front, 0, 0.12, z - 0.18, z + 0.18, 0.05, 0.16, GREEN)
    for z in (-0.48, 0, 0.48):
        bolt(p, front(0.26, z, 0.05), (0, -1, 0), 0.04, 0.05)
    return p.build()


def anchor(name, r, spokes):
    """A round cast-iron plate that spreads the pull of a tie over the concrete, with a rim, ribs and the nut on the tie's end."""
    p = Part(name)
    out = Vector((0, -1, 0))
    lathe(p, Vector((0, 0, 0)), out, [(0, r), (0.09, r), (0.105, r - 0.02), (0.105, r * 0.86), (0.065, r * 0.82), (0.075, r * 0.42), (0.14, r * 0.38), (0.15, r * 0.34), (0.15, 0)], CAST, 32)
    for i in range(spokes):
        a = 2 * math.pi * (i + 0.5) / spokes
        strip(p, front, (r * 0.36 * math.cos(a), r * 0.36 * math.sin(a)), (r * 0.84 * math.cos(a), r * 0.84 * math.sin(a)), r * 0.09, 0.05, 0.1, CAST)
    lathe(p, Vector((0, -0.15, 0)), out, [(0, r * 0.29), (r * 0.2, r * 0.29), (r * 0.23, r * 0.25), (r * 0.23, 0)], IRON, 6)
    lathe(p, Vector((0, -0.15 - r * 0.23, 0)), out, [(0, r * 0.14), (r * 0.12, r * 0.14), (r * 0.14, r * 0.11), (r * 0.14, 0)], IRON, 10)
    return p.build()


MODELS = {
    "workshop-bay": lambda: bay("workshop-bay"),
    "workshop-door-bay": lambda: bay("workshop-door-bay", True),
    "deck-hanger": hanger,
    "gallery-girder": lambda: girder("gallery-girder", BAY),
    "gallery-girder-end": lambda: girder("gallery-girder-end", 2.4, False),
    "shaft-ring": ring_quarter,
    "ring-strut": lambda: strut("ring-strut", -2.2, 0),
    "ring-strut-east": lambda: strut("ring-strut-east", -3.8, -2.35),
    "ring-strut-west": lambda: strut("ring-strut-west", -3.8, 2.35),
    "tie-bar": tie_bar,
    "tie-end": tie_end,
    "anchor-plate": lambda: anchor("anchor-plate", 0.62, 8),
    "anchor-plate-small": lambda: anchor("anchor-plate-small", 0.36, 6),
}
