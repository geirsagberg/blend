"""Bent sheets with holes in them: the skin of a train, and whatever sits on it.

A skin is a function from a spot on a flat sheet (`a` along it and `b` up it, in meters) and a height off the sheet to a spot in space.
Outlines are drawn on the flat sheet, and follow the skin when it bends."""

import math

from kit import Part
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt


def rounded(a, b, wide, high, radius, steps=5):
    """The outline of a rounded rectangle around (a, b), counterclockwise. `radius` is one number, or one for the bottom and one for the top."""
    low, top = radius if isinstance(radius, tuple) else (radius, radius)
    out = []
    for sa, sb, r, start in ((1, -1, low, -90), (1, 1, top, 0), (-1, 1, top, 90), (-1, -1, low, 180)):
        ca, cb = a + sa * (wide / 2 - r), b + sb * (high / 2 - r)
        for i in range(steps + 1):
            t = math.radians(start + 90 * i / steps)
            out.append((ca + r * math.cos(t), cb + r * math.sin(t)))
    return out


def circle(a, b, radius, steps=20):
    return [(a + radius * math.cos(2 * math.pi * i / steps), b + radius * math.sin(2 * math.pi * i / steps)) for i in range(steps)]


def grown(loop, by):
    """An outline moved outwards."""
    out = []
    for i, (a, b) in enumerate(loop):
        (pa, pb), (na, nb) = loop[i - 1], loop[(i + 1) % len(loop)]
        ta, tb = na - pa, nb - pb
        long = math.hypot(ta, tb) or 1
        out.append((a + tb / long * by, b - ta / long * by))
    return out


def inside(loop, a, b):
    hit = False
    for (xa, ya), (xb, yb) in zip(loop, [*loop[1:], loop[0]]):
        if (ya > b) != (yb > b) and a < (xb - xa) * (b - ya) / (yb - ya) + xa:
            hit = not hit
    return hit


class Plain(Part):
    """A part as it is seen from afar: without rivets, thin bars and what lies between them. `same` says which materials look alike there."""

    same: dict = {}

    def build(self):
        self.mats = [self.same.get(mat, mat) for mat in self.mats]
        return super().build()

    def tube(self, path, radius, mat, sides=12, caps=True, smooth=True, uv_scale=(1, 1)):
        if max(radius if isinstance(radius, (list, tuple)) else [radius]) < 0.034:
            return self
        return super().tube(path, radius, mat, min(sides, 5), False, smooth, uv_scale)

    def blob(self, center, size, mat, bumps=0.0, freq=1.0, seed=0, rings=10, sides=16, smooth=True):
        return super().blob(center, size, mat, bumps, freq, seed, 4, 6, smooth)


class Skin:
    """`at(a, b)` is the skin itself. `way` is 1 if a, b and the way out follow the right hand, and -1 if not."""

    def __init__(self, part, at, way=1):
        self.part, self.at, self.way = part, at, way
        self.plain = isinstance(part, Plain)

    def off(self, a, b, up=0.0):
        point = Vector(self.at(a, b))
        if not up:
            return point
        e = 0.004
        across = Vector(self.at(a + e, b)) - Vector(self.at(a - e, b))
        along = Vector(self.at(a, b + e)) - Vector(self.at(a, b - e))
        return point + across.cross(along).normalized() * self.way * up

    def _face(self, *corners):
        return corners if self.way > 0 else corners[::-1]

    def sheet(self, outline, holes, mat, up=0.0, step=(0.5, 0.5), back=False):
        """Fills an outline, apart from the holes."""
        if self.plain:
            step = tuple(3 * each for each in step)
        # Long edges follow the bend too.
        rim = []
        for (a0, b0), (a1, b1) in zip(outline, [*outline[1:], outline[0]]):
            count = max(1, math.ceil(max(abs(a1 - a0) / step[0], abs(b1 - b0) / step[1]) - 0.01))
            rim += [(a0 + (a1 - a0) * i / count, b0 + (b1 - b0) * i / count) for i in range(count)]
        outline = rim
        points = [*outline]
        edges = [(i, (i + 1) % len(outline)) for i in range(len(outline))]
        for hole in holes:
            first = len(points)
            points += hole
            edges += [(first + i, first + (i + 1) % len(hole)) for i in range(len(hole))]
        lows, highs = [min(p[k] for p in outline) for k in (0, 1)], [max(p[k] for p in outline) for k in (0, 1)]
        counts = [max(1, round((high - low) / each)) for low, high, each in zip(lows, highs, step)]
        near = min(step) * 0.3
        rims = [grown(hole, near) for hole in holes]
        core = grown(outline, -near)
        for i in range(1, counts[0]):
            for k in range(1, counts[1]):
                a, b = (low + (high - low) * n / count for low, high, n, count in zip(lows, highs, (i, k), counts))
                if inside(core, a, b) and not any(inside(rim, a, b) for rim in rims):
                    points.append((a, b))
        # Triangles come out even when the steps are alike.
        flat, _, faces, *_ = delaunay_2d_cdt([Vector((a / step[0], b / step[1])) for a, b in points], edges, [], 0, 1e-5)
        flat = [(a * step[0], b * step[1]) for a, b in flat]
        kept = []
        for face in faces:
            a, b = (sum(flat[i][k] for i in face) / len(face) for k in (0, 1))
            if inside(outline, a, b) and not any(inside(hole, a, b) for hole in holes):
                kept.append(self._face(*face)[:: -1 if back else 1])
        self.part.add([self.off(a, b, up) for a, b in flat], kept, mat, True, flat)
        return self

    def strip(self, loop_a, up_a, loop_b, up_b, mat, smooth=True, closed=True):
        """A band between two outlines with as many points. `loop_a` is the outer one."""
        n = len(loop_a)
        verts = [self.off(a, b, up_a) for a, b in loop_a] + [self.off(a, b, up_b) for a, b in loop_b]
        faces = [self._face(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n if closed else n - 1)]
        run = [0.0]
        for one, two in zip(verts[: n - 1], verts[1:n]):
            run.append(run[-1] + (two - one).length)
        uvs = [(d, 0) for d in run] + [(d, (verts[n + i] - verts[i]).length) for i, d in enumerate(run)]
        self.part.add(verts, faces, mat, smooth, uvs)
        return self

    def band(self, loop, inner, outer, up, mat):
        """A flat frame that stands `up` off the skin, from `inner` to `outer` outside an outline."""
        a, b = grown(loop, outer), grown(loop, inner)
        if self.plain:
            return self.strip(a, up, b, up, mat, smooth=False)
        self.strip(a, 0, a, up, mat, smooth=False)
        self.strip(a, up, b, up, mat, smooth=False)
        return self.strip(b, up, b, 0, mat, smooth=False)

    def bead(self, loop, radius, mat, up=0.0, sides=6, closed=True):
        """A round bead along an outline."""
        path = [self.off(a, b, up) for a, b in loop]
        self.part.tube([*path, path[0]] if closed else path, radius, mat, sides, caps=not closed)
        return self

    def line(self, a0, b0, a1, b1, wide, up, mat, steps=1):
        """A flat strip that stands a little off the skin."""
        if self.plain and wide < 0.02:
            return self
        long = math.hypot(a1 - a0, b1 - b0)
        na, nb = -(b1 - b0) / long * wide / 2, (a1 - a0) / long * wide / 2
        spots = [(a0 + (a1 - a0) * i / steps, b0 + (b1 - b0) * i / steps) for i in range(steps + 1)]
        low, top = [(a - na, b - nb) for a, b in spots], [(a + na, b + nb) for a, b in spots]
        for (one, up_a), (two, up_b) in (((low, 0), (low, up)), ((low, up), (top, up)), ((top, up), (top, 0))) if not self.plain else (((low, up), (top, up)),):
            self.strip(one, up_a, two, up_b, mat, smooth=False, closed=False)
        return self

    def rivets(self, spots, mat, radius=0.013, high=0.007):
        for a, b in [] if self.plain else spots:
            ring = [self.off(a + radius * math.cos(k * math.pi / 3), b + radius * math.sin(k * math.pi / 3)) for k in range(6)]
            self.part.add([*ring, self.off(a, b, high)], [self._face(k, (k + 1) % 6, 6) for k in range(6)], mat, True)
        return self


def row(a0, b0, a1, b1, each):
    """Spots along a line, `each` meters apart."""
    count = max(1, round(math.hypot(a1 - a0, b1 - b0) / each))
    return [(a0 + (a1 - a0) * i / count, b0 + (b1 - b0) * i / count) for i in range(count + 1)]
