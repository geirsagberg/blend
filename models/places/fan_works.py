"""The extractor faces -Y. All dimensions are in metres from the shaft."""
from math import cos, sin, tau, pi

from kit import Part
from random import Random


def bolt(p, x, z, face, r):
    p.tube([(x, face + r * f, z) for f in (0, -.48, -.6)], [r, r, .8 * r], "brass", 8, smooth=False)


def flange(p, profile, mat="steel", opening=()):
    """Turn a section of the casing around the shaft."""
    count = 96
    verts = [(r * cos(tau * j / count), y, r * sin(tau * j / count)) for r, y in profile for j in range(count)]
    faces = []
    for row in range(len(profile) - 1):
        for j in range(count):
            if j in opening:
                continue
            a = row * count + j
            b = row * count + (j + 1) % count
            faces.append((a, b, b + count, a + count))
    p.add(verts, faces, mat)


def rotor():
    p = Part("rotor")
    # Six pitched blades, rolled at the edges and swept back towards the tips.
    for i in range(6):
        p.at(ry=-i * tau / 6)
        verts, faces = [], []
        for j in range(33):
            t = j / 32
            r = 3.75 + 25.95 * t
            for k in range(17):
                s = k / 8 - 1
                a = -.04 * sin(pi * t) + s * (1.4 + 4.1 * t + .8 * sin(t * pi)) / r
                verts.append((r * cos(a), .94 * s * (1.3 - t) + .57 * s * s, r * sin(a)))
                a = j * 17 + k
                if j and k:
                    faces.append((a - 18, a - 1, a, a - 17))
        p.add(verts, faces, "steel", True)
        for edge in (0, 16):
            p.tube(verts[edge::17], .083, "brass", 6)
        p.box((4.38, -.98, -.4), (1.86, .9, 2.1), "frame")
        for z in (-1.5, -.1):
            bolt(p, 4.86, z, -1.43, .15)
    p.at()
    p.tube([(0, y, 0) for y in (2.6, -1.1, -1.52, -1.72)], [4, 4, 3.86, 2.8], "frame", 64, smooth=False)
    p.tube([(0, -1.72, 0), (0, -1.9, 0)], 1.12, "zinc", 48)
    for i in range(16):
        a = tau * i / 16
        bolt(p, 1.44 * cos(a), 1.44 * sin(a), -1.78, .105)
    return p.build()


def duct():
    p = Part("duct")
    flange(p, [(32.8, -26), (32.8, -29), (32.52, -29.3), (30.1, -29.3), (29.84, -29), (29.84, -26), (31.72, -26)], "steel")
    flange(p, [(30.28, -29.32), (30.08, -29.32), (29.82, -29)], "brass")
    for i in range(64):
        p.at(ry=-i * tau / 64)
        bolt(p, 31.47, 0, -29.32, .39)
        if i % 4 == 1:
            p.box((31.4, -29.33, 0), (2.5, .05, .05), "frame")
    p.at()
    flange(p, [(31.7, -28), (31.7, -9.5)], "concrete")
    flange(p, [(31.7, -9.5), (31.7, -6.5)], "concrete", range(92, 95))
    flange(p, [(31.7, -6.5), (31.7, 52)], "concrete")
    for y in (-24, -14, -4.3, 4, 12, 20, 28, 36, 44):
        flange(p, [(31.8, y - 1.7), (30.25, y - 1.7), (30.13, y - 1.58), (30.13, y + 1.55), (31.8, y + 1.55)], "roof")
        flange(p, [(31.7, y - 2.2), (31.57, y - 2.2), (31.57, y - 2.05), (31.7, y - 2.05)], "frame")
        if y > 0:
            a = 3.01
            p.tube([(30 * cos(a + k * .024), y, 30 * sin(a + k * .024)) for k in range(-5, 6)], .21, "ceramic", 6)
    flange(p, [(30.3, -2.5), (30, -2.3), (30, 2.8), (31.7, 2.8)], "steel")
    for i in range(96):
        p.at(ry=-i * tau / 96)
        bolt(p, 30.79, 0, -3.3, .17)
    p.at()
    # The front bearing stands still. Its three box arms reach the ring at depth 24.
    p.tube([(0, y, 0) for y in (-1.8, -4.8, -5, -5.26)], [2.64, 2.64, 2.42, 2.21], "steel", 64, smooth=False)
    p.tube([(0, -5.26, 0), (0, -5.41, 0)], 1.53, "zinc", 48)
    for i in range(14):
        a = tau * i / 14
        bolt(p, 1.9 * cos(a), 1.9 * sin(a), -5.26, .145)
    for i in range(3):
        p.at(ry=-pi / 2 - i * tau / 3)
        p.box((16, -4, 0), (29, .95, 1), "frame")
        for s in (-1, 1):
            p.box((16, -4, s * .5), (29, 1.23, .14), "steel")
        for x in (2.6, 29.5):
            p.box((x, -4, 0), (1.54, 1.57, 2.1), "steel")
            for z in (-.53, .53):
                bolt(p, x, z, -4.78, .19)
    # The high-voltage feeds are clamped to the liner with ceramic spacers.
    p.at()
    for h in (-13.3, -13.52, -13.74, -15.45):
        x = (29.8 ** 2 - h ** 2) ** .5
        p.tube([(x, -z, h - .26 * sin(pi * (z - 2) / 6) ** 2) for z in range(2, 29)], .083, "frame", 8)
    for z in (2, 8, 14, 20, 26):
        p.box((26.4, -z, -14.4), (.3, .27, 2.6), "frame")
        p.box((27.65, -z, -13.2), (2.6, .23, .25), "steel")
        p.tube([(26.4, -z, -13.2), (26.4, -z, -11.2)], .1, "zinc", 8)
        for i in range(5):
            h = -13.23 + i * .23
            p.tube([(26.4, -z, h), (26.4, -z, h + .1)], [.24, .19], "glaze", 10)
    # The far galleries diminish into the hill.
    for i in range(23):
        r = .86 ** i
        y = 52 + 46 * (1 - r)
        p.at(z=-21 * (1 - r), y=y, scale=r)
        flange(p, [(31.7, 0), (30, 0), (30, 2.5), (31.7, 2.5)], "roof")
        # Match the next ring exactly, including its lower centre.
        for j in range(96):
            edge = []
            for a in (j * tau / 96, (j + 1) * tau / 96):
                x, z = 31.7 * cos(a), 31.7 * sin(a)
                edge.extend([(x, 2.5, z), (.86 * x, 6.44, .86 * z - 2.94)])
            p.add(edge, [(0, 1, 3, 2)], "concrete")
        p.tube([(-29.92, 1, 1.), (-29.29, 1, 6.)], .29, "ceramic", 6)
        p.box((24, 3.4, -20), (4.1, 7, .5), "steel")
        p.box((22, 1, -19), (.65, .56, .92), "lamp")
    p.at(y=96.8, z=-21)
    p.tube([(0, 0, 0), (0, .5, 0)], 1.94, "ceramic", 20)
    return p.build()


def lamp(p, x, y, z):
    p.blob((x, y, z), (.099, .099, .147), "lamp", rings=6, sides=12)
    p.tube([(x, y, z + h) for h in (.12, .2, .25)], [.16, .09, .04], "frame", 12)
    p.tube([(x, y, z - .17), (x, y, z - .12)], [.07, .13], "steel", 12)
    for i in range(6):
        a = tau * i / 6
        p.tube([(x + .114 * cos(a), y + .114 * sin(a), z + dz) for dz in (-.13, .14)], .011, "frame", 6)
    for dz in (-.055, .026):
        p.tube([(x, y, z + dz), (x, y, z + dz + .014)], .122, "steel", 12, smooth=False)


def rail(p, x0, x1, y, lights=()):
    count = round((x1 - x0) / 1.15)
    for i in range(count + 1):
        x = x0 + (x1 - x0) * i / count
        p.box((x, y, .043), (.138, .138, .09), "frame")
        p.tube([(x, y, 0), (x, y, 1.1)], .041, "steel", 8)
        p.tube([(x, y, 1.04), (x, y, 1.15)], .058, "brass", 8)
    for z, r in ((.28, .021), (.76, .02), (1.1, .043)):
        p.tube([(x0, y, z), (x1, y, z)], r, "steel", 10)
    for x in lights:
        p.tube([(x, y, 0), (x, y, .87)], .046, "steel", 8)
        lamp(p, x, y, .99)


def walk(p, left, right, width):
    count = round((right - left) / 1.2)
    span = (right - left) / count
    for i in range(count):
        p.box((left + (i + .5) * span, 0, -.052), (span - .009, width, .104), "roof")
    for side in (-1, 1):
        y = side * (width / 2 - .07)
        p.box(((left + right) / 2, y, -.157), (right - left, .145, .146), "steel")


def walks():
    p = Part("walks")
    # The two cantilevers stand clear of the rotor and meet the inspection galleries.
    p.at(x=9.4, y=-6.25, z=-18.6, rz=-.36)
    for left, right in ((-8, -2.3), (2.3, 13)):
        walk(p, left, right, 3)
        for side in (-1, 1):
            rail(p, left, right, side * 1.4, (-7.4, -4.1) if left < 0 and side == -1 else ())
            p.box(((left + right) / 2, side * 1.34, -.38), (right - left, .18, .37), "frame")
        tip = right if left < 0 else left
        for i in range(9):
            y = sin(i * 7) * 1.3
            p.tube([(tip, y, -.1), (tip + .23 * sin(i), y + .15, -.56), (tip + .4 * sin(i), y, -.74 - 1.4 * cos(i) ** 2)], .03, "frame", 5)
        s = -1 if left < 0 else 1
        for y in (-1.25, 1.25):
            p.beam((s * 3.5, y, -3.45), (tip + s * 1.4, y, -.42), .28, "steel")
            p.beam((s * 3.5, y, -3.45), (s * 6, y, -.42), .37, "steel")
            p.beam((s * 3.5, y, -3.45), (s * 7, y, -.42), .19, "steel")
            p.beam((s * 3.5, y, -3.45), (s * 9.5, y, -14), .27, "steel")
    p.at(21.5, -11, -18.6, rz=-pi / 2)
    walk(p, 0, 17, 3)
    rail(p, 1.42, 17, -1.4, range(4, 17, 5))
    for x in range(2, 17, 5):
        p.beam((x, -1.3, -.16), (x, .6, -4), .21, "steel")
    p.at(23, 3, -20, rz=pi / 2)
    walk(p, 0, 49, 3)
    rail(p, 0, 49, 1.4, range(2, 49, 3))
    for x in range(0, 50, 4):
        p.beam((x, 1.32, -.16), (x, -.1, -4), .18, "steel")
    p.at()
    # The upper inspection walk and its side passage.
    p.at(28.15, -28, -7, rz=pi / 2)
    for a, b in ((-3, 8), (11, 23)):
        walk(p, a, b, 1.8)
        rail(p, a, b, .84)
        rail(p, max(0, a), min(b, 18.5), -.84)
        for x in range(a, b + 1, 3):
            p.beam((x, .8, -.21), (x, -2, -3.4), .19, "steel")
            p.box((x, -.65, -.26), (.21, 3, .15), "frame")
    p.box((8, -1.7, 2), (21, 1.4, 12), "roof")
    p.box((21, -1.7, 5.5), (5, 1.4, 5), "roof")
    p.box((22.5, -1.7, 1.5), (2, 1.4, 3), "roof")
    p.box((21, -1.7, -2.2), (5, 1.4, 4.4), "roof")
    p.box((22.9, 0, 1.6), (.3, 2.2, 3.2), "steel")
    p.box((22.7, 0, 1.1), (.25, 1.45, 2.2), "frame")
    p.box((22.45, .48, 1.05), (.25, .18, .12), "brass")
    for x in (0, 7, 12, 18, 22):
        p.beam((x, -1, 2.4), (x, -.56, 2.4), .056, "steel")
        lamp(p, x, -.56, 2.22)
        p.box((x - .44, -.98, 2), (.13, .17, 11), "steel")
        for k in range(12):
            p.box((x - .44, -.88, k * .8 - 2), (.12, .06, .12), "brass")
    for z in (2.46, 2.62):
        p.tube([(-2, -.93, z), (23, -.93, z)], .041, "steel", 8)
    # Return around the outside of the rotor via a lined side bore.
    p.at(29.05, -8, -7)
    walk(p, 0, 6.35, 3)
    p.box((3.18, 0, 3.55), (6.36, 3, 1.1), "concrete")
    p.box((3.18, 0, -.85), (6.36, 3, 1.2), "concrete")
    p.box((3.18, -1.6, 1.5), (6.36, .2, 3), "roof")
    p.box((1.68, 1.6, 1.5), (3.36, .2, 3), "roof")
    for h in (2.55, 2.74):
        p.tube([(0, -1.36, h), (5.93, -1.36, h), (6.21, -1, h), (6.21, 14, h)], .054, "steel", 8)
    p.at(33.9, -6.5, -7, rz=pi / 2)
    walk(p, 0, 12.5, 3)
    p.box((6.25, 0, 3.2), (12.5, 3, .4), "concrete")
    p.box((6.25, 1.6, 1.5), (12.5, .2, 3), "roof")
    p.box((4.75, -1.6, 1.5), (15.5, .2, 3), "roof")
    for x in (-1.5, 4.5, 10.5):
        p.beam((x, -1.5, 2.4), (x, -1.23, 2.4), .065, "steel")
        lamp(p, x, -1.23, 2.22)
    p.box((12.5, 0, 1.5), (.2, 3.4, 3), "roof")
    p.box((12.32, 0, 1.05), (.16, 1.23, 2.1), "steel")
    p.box((12.2, .44, 1), (.1, .22, .1), "brass")

    p.at(28.15, -30, -7)
    walk(p, 0, 22, 1.8)
    rail(p, 1, 20.5, -.83, (3, 9, 15, 20))
    for x in range(1, 22, 3):
        p.beam((x, -.84, -.2), (x, 1.8, -2.5), .15, "steel")
    p.box((6, .89, 1.15), (1.36, .23, 2.3), "frame")
    p.box((6, .72, 1.05), (1.12, .18, 2.1), "steel")
    p.box((6.4, .58, 1.04), (.14, .14, .08), "brass")
    lamp(p, 6, .52, 2.4)
    return p.build()



def headland():
    """Split basalt around the iron lip. The outer edge runs back into the valley slope."""
    rng = Random(8)
    p = Part("headland")
    # Break a square grid around a circular hole into vertical outcrops.
    def rock(x, y, z):
        return x, -z, y

    rows = []
    for k in range(17):
        t = k / 16
        row = []
        for j in range(192):
            a = tau * j / 192
            c, s = cos(a), sin(a)
            end = min((68 if c > 0 else -48) / c if abs(c) > .0001 else 1000,
                      (51 if s > 0 else -37) / s if abs(s) > .0001 else 1000)
            r = 32 + (end - 32) * t
            x, h = c * r, s * r
            crown = max(0, abs(x) - 23)
            h -= max(0, h / 51) ** 2 * (crown * .57 + 3 * sin(x * .47) + 1.5 * cos(x * .8)) * t
            relief = sin(x * 1.1 + h * .13) + .7 * cos(x * .55 - h * .16) + rng.uniform(-1, 1)
            z = 27.9 + min(1, t * 4) * (relief * 1.2 + max(0, -h - 11) * .42 - max(0, h) * .08)
            if abs(x) > 24 and h < 2:
                # The approach is cut into the cliff.
                z = min(z, 28.8 + .16 * sin(x))
                if x > 24:
                    z += min(4.15, max(0, (-h - 8) * 1.3))
            row.append(rock(x, h, z))
        rows.append(row)
    # Shoulders and the crown continue back into the hill.
    for k in range(1, 12):
        rows.append([(x, y + k * 9, h + k * .65 + rng.uniform(-1, 1)) for x,y,h in rows[16]])
    faces = []
    for i in range(len(rows)-1):
        for j in range(192):
            a = i * 192 + j
            b = i * 192 + (j + 1) % 192
            faces += [(a, b, a + 192), (b, b + 192, a + 192)]
    p.add([v for row in rows for v in row], faces, "concrete_dark")
    return p.build()


MODELS = {"fan-works-headland": headland, "fan-works-rotor": rotor, "fan-works-duct": duct, "fan-works-walks": walks}
