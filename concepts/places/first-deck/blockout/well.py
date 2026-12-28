# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2"]
# ///
"""The light well's mirrors: where they stand, how they turn and where the light goes. Game coordinates: meters, y up, sea at -z.

Eight mirrors on the deck follow the sun and throw it up to eight fixed mirrors in a chandelier over the well.
The chandelier faces down, and throws the light straight down the shaft at any hour.

uv run well.py   prints how much light gets through for each sun, and draws ../well-section.svg
"""

import math
from pathlib import Path

import bpy  # noqa: F401  mathutils comes with it
from mathutils import Vector as V

WELL = (0.0, -12.0)
SHAFT, STEAM, GROUND = 8.0, 14.0, -24.0
UP = V((0, 1, 0))

# Two arcs, east and west, that leave the view from the start open. Angles run from +x toward inland.
# 27 degrees apart, the mirrors turn freely, and the feet of the arches fit between them.
ARCS = (6, 39, 141, 174, 201, 228, 312, 339)
ARC_R, MIRROR_Y, MIRROR_W, MIRROR_H = 10.0, 43.0, 3.0, 3.6
# The chandelier: an octagon ring of trapezoids with an open middle.
RING_Y, RING_IN, RING_OUT = 51.0, 3.0, 6.9


def sun(around, up):
    """Toward the sun, from the angles weather.ts uses: 0 is out to sea, 90 to the right."""
    a, u = math.radians(around), math.radians(up)
    return V((math.sin(a) * math.cos(u), math.sin(u), -math.cos(a) * math.cos(u)))


AFTERNOON = sun(52, 24)


def around(angle, r, y):
    a = math.radians(angle)
    return V((WELL[0] + r * math.cos(a), y, WELL[1] + r * math.sin(a)))


class Mirror:
    """A flat mirror at c with normal n. h runs up it, toward `up`, and w across. lo and hi are its half widths at the foot and the top."""

    def __init__(self, c, n, height, lo, hi, up=UP):
        self.c, self.n, self.half, self.lo, self.hi = c, n.normalized(), height / 2, lo, hi
        self.h = (up - self.n * up.dot(self.n)).normalized()
        self.w = self.h.cross(self.n)

    def at(self, i, j):
        """A point on the glass, for i and j from -1 to 1."""
        return self.c + self.w * (i * (self.lo + (self.hi - self.lo) * (j + 1) / 2)) + self.h * (j * self.half)

    def bounce(self, d):
        return d - self.n * (2 * d.dot(self.n))

    def meet(self, o, d):
        """How far along a ray meets the glass, or None."""
        dn = d.dot(self.n)
        if abs(dn) < 1e-9:
            return None
        t = (self.c - o).dot(self.n) / dn
        q = o + d * t - self.c
        j = q.dot(self.h) / self.half
        if t < 1e-3 or abs(j) > 1 or abs(q.dot(self.w)) > self.lo + (self.hi - self.lo) * (j + 1) / 2:
            return None
        return t


def chandelier():
    """The fixed mirrors. Each splits the angle between its own mirror on the deck and straight down."""
    out = []
    for i, angle in enumerate(ARCS):
        c = around(22.5 + 45 * i, (RING_IN + RING_OUT) / 2, RING_Y)
        n = (around(angle, ARC_R, MIRROR_Y) - c).normalized() - UP
        half = [r * math.tan(math.radians(22.5)) - 0.08 for r in (RING_IN, RING_OUT)]
        out.append(Mirror(c, n, RING_OUT - RING_IN, *half, up=c - around(0, 0, RING_Y)))
    return out


def trackers(to_sun=AFTERNOON):
    """The mirrors on the deck. Each splits the angle between the sun and its mirror in the chandelier."""
    out = []
    for angle, f in zip(ARCS, chandelier()):
        c = around(angle, ARC_R, MIRROR_Y)
        out.append(Mirror(c, to_sun + (f.c - c).normalized(), MIRROR_H, MIRROR_W / 2, MIRROR_W / 2))
    return out


def down_the_shaft(o, d):
    """Whether a ray clears the railing, the rim, the shaft's wall and the ring beams on its way to the steam."""
    for y, r in ((41.1, 8.15), (40, SHAFT), (32, 7.55), (24, 7.55), (16, 7.55), (STEAM, SHAFT)):
        q = o + d * ((y - o.y) / d.y)
        if math.hypot(q.x - WELL[0], q.z - WELL[1]) > r:
            return False
    return True


def light(to_sun, k=12):
    """Square meters of sunlight that the mirrors on the deck catch, that reach the chandelier, and that reach the steam."""
    deck, top = trackers(to_sun), chandelier()
    caught = turned = steam = 0.0
    for m, f in zip(deck, top):
        share = 4 * m.half * m.hi * to_sun.dot(m.n) / k**2
        d = m.bounce(-to_sun)
        e = f.bounce(d)
        for i in range(k):
            for j in range(k):
                o = m.at((2 * i + 1) / k - 1, (2 * j + 1) / k - 1)
                if any(x is not m and x.meet(o, to_sun) for x in (*deck, *top)):
                    continue
                caught += share
                t = f.meet(o, d)
                if t is None or any(x not in (m, f) and (x.meet(o, d) or t) < t for x in (*deck, *top)):
                    continue
                turned += share
                if down_the_shaft(o + d * t, e):
                    steam += share
    return caught, turned, steam


def section(to_sun=AFTERNOON):
    """A section through the well at z -12, facing the sea. Everything outside the plane is moved straight onto it."""
    s = 7
    X, Y = lambda x: 300 + s * x, lambda y: 460 - s * y
    out = []
    line = lambda p, q, stroke, width, more="": out.append(
        f'<line x1="{X(p[0]):.1f}" y1="{Y(p[1]):.1f}" x2="{X(q[0]):.1f}" y2="{Y(q[1]):.1f}" stroke="{stroke}" stroke-width="{width}" {more}/>')
    shape = lambda pts, more: out.append(f'<polygon points="{" ".join(f"{X(p[0]):.1f},{Y(p[1]):.1f}" for p in pts)}" {more}/>')
    slab = lambda x0, x1, y0, y1, more: shape([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], more)
    text = lambda x, y, t, more='fill="#333"': out.append(f'<text x="{X(x):.1f}" y="{Y(y):.1f}" {more}>{t}</text>')

    slab(-43, 43, GROUND, STEAM, 'fill="#e9eef0"')
    line((-43, STEAM), (43, STEAM), "#9fb0b6", 1, 'stroke-dasharray="6 4"')
    line((-43, GROUND), (43, GROUND), "#5a4a3a", 2)
    for e in (-1, 1):
        slab(e * 9, e * 13, GROUND, 37, 'fill="#9c958a"')
        slab(e * SHAFT, e * 13, 37, 40, 'fill="#bdb6a8" stroke="#555"')
        slab(e * SHAFT, e * 13, 26.2, 26.8, 'fill="#bdb6a8" stroke="#555"')
        slab(e * SHAFT, e * 8.4, 26.8, 37, 'fill="#bdb6a8" stroke="#555"')
        for y in (32, 24, 16):
            slab(e * 7.55, e * 7.95, y - 0.25, y + 0.25, 'fill="#333"')
        line((e * 8.25, 40), (e * 8.25, 41.1), "#333", 1)
        line((e * 3.3, 55.8), (e * 3.3, 51.9), "#333", 1)
    for r, rise in ((12.4, 17.4), (11.6, 16.3)):
        pts = " ".join(f"{X(r * math.cos(math.pi * i / 40)):.1f},{Y(40 + rise * math.sin(math.pi * i / 40)):.1f}" for i in range(41))
        out.append(f'<polyline points="{pts}" fill="none" stroke="#333" stroke-width="1.5"/>')
    deck, top = trackers(to_sun), chandelier()
    # The light of the two mirrors that stand nearest the plane.
    for i in (0, 3):
        m, f = deck[i], top[i]
        d = m.bounce(-to_sun)
        e = f.bounce(d)
        path = []
        # The two edges that lie farthest apart in this view.
        edge = max(((1, 0), (0, 1)), key=lambda q: abs(m.at(*q).x - m.c.x))
        for k in (-1, 0, 1):
            o = m.at(edge[0] * k, edge[1] * k)
            a = o + to_sun * ((62 - o.y) / to_sun.y if i else 26)
            hit = o + d * ((f.c - o).dot(f.n) / d.dot(f.n))
            path.append((a, o, hit, hit + e * ((hit.y - STEAM) / -e.y), hit + e * ((hit.y - GROUND) / -e.y)))
        for k in range(4):
            shape([path[0][k], path[0][k + 1], path[2][k + 1], path[2][k]], f'fill="#e8b84a" fill-opacity="{0.2 if k == 3 else 0.35}"')
            line(path[1][k], path[1][k + 1], "#c98a10", 1.2, 'stroke-dasharray="4 3"' if k == 3 else "")
    for m, fill in [*((m, "#8fa9b5") for m in deck), *((m, "#5f7f8d") for m in top)]:
        shape([m.at(i, j) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))], f'fill="{fill}" stroke="#222" stroke-width="0.8"')
    for m in deck:
        line((m.c.x, 40), m.c - m.n * 0.4, "#333", 2)
    line((0, 40), (0, 41.7), "#000", 1.5)
    text(-42, 62.5, "Section through the light well at z −12, facing the sea. 7 px = 1 m.", 'font-size="12" font-weight="bold"')
    text(24, 60, "Sun, 24° up and")
    text(24, 58.2, "52° right of the sea")
    text(-42, 53, "Fixed mirrors, y 51,")
    text(-42, 51.2, "face down the shaft")
    text(-42, 45, "Eight mirrors, y 43,")
    text(-42, 43.2, "follow the sun")
    text(-42, 57, "Two arches, crown y 57.4")
    text(14.5, 37.8, "Deck 40")
    text(14.5, 30, "Hall, y 26.8")
    text(14.5, 23.5, "Ring beams, y 32, 24, 16")
    text(-42, STEAM + 1, "Top of the steam, y 14", 'fill="#6e8790"')
    text(-42, GROUND - 2.2, "Street, y −24", 'fill="#5a4a3a"')
    text(0.6, 40.5, "1.7 m", 'font-size="8"')
    return "\n".join(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 650" font-family="Helvetica, Arial, sans-serif" font-size="10">',
                      "<!-- Drawn by blockout/well.py from the numbers the block-out is built with. -->",
                      '<rect width="600" height="650" fill="#f4f1ea"/>', *out, "</svg>", ""])


if __name__ == "__main__":
    for name, a, up in (("afternoon", 52, 24), ("dusk", 28, 9), ("sunset", -12, 10), ("harvest", 112, 50), ("clear", 200, 42)):
        caught, turned, steam = light(sun(a, up))
        print(f"{name}: sun {a}°, {up}° up. Caught {caught:.0f} m², onto the chandelier {turned:.0f}, down to the steam {steam:.0f}")
    (Path(__file__).parent.parent / "well-section.svg").write_text(section())
