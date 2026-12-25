"""A numpy mesh builder and the basic shapes everything in the core scenes is made of. Meters, Z up."""

import math

import bpy
import numpy as np
from mathutils import Matrix, Vector

TAU = 2 * math.pi


def vec(*p):
    return np.array(p, float)


def unit(v):
    v = np.asarray(v, float)
    return v / (np.linalg.norm(v) or 1)


def frame(forward, up=(0, 0, 1)):
    """Right, forward and up axes as the columns of a rotation."""
    f = unit(forward)
    r = np.cross(f, up)
    r = unit(r) if np.linalg.norm(r) > 1e-6 else unit(np.cross(f, (0, 1, 0)))
    return np.stack([r, f, np.cross(r, f)], 1)


def place(x=0, y=0, z=0, rz=0, rx=0, ry=0, scale=1):
    s = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, "Z") @ Matrix.Rotation(ry, 4, "Y") @ Matrix.Rotation(rx, 4, "X") @ Matrix.Diagonal((*s, 1))


def smoothstep(t):
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


# ------------------------------------------------------------------ paths


def path(points):
    return np.asarray(points, float).reshape(-1, 3)


def rounded(points, radius, steps=8):
    """A polyline with rounded corners, as pipes and tracks have."""
    pts = path(points)
    out = [pts[0]]
    for a, c, b in zip(pts, pts[1:], pts[2:]):
        u, w = unit(a - c), unit(b - c)
        r = min(radius, np.linalg.norm(a - c) * 0.49, np.linalg.norm(b - c) * 0.49)
        half = math.acos(np.clip(u @ w, -1, 1)) / 2
        if abs(half - math.pi / 2) < 1e-3:
            continue
        # A true circular arc that touches both legs.
        center = c + unit(u + w) * (r / math.cos(half))
        p0, p1 = c + u * r - center, c + w * r - center
        sweep = math.acos(np.clip(unit(p0) @ unit(p1), -1, 1))
        for i in range(steps + 1):
            t = i / steps
            out.append(center + (p0 * math.sin((1 - t) * sweep) + p1 * math.sin(t * sweep)) / math.sin(sweep))
    return np.array([*out, pts[-1]])


def catmull(points, steps=12):
    """A smooth curve through every point."""
    p = path(points)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(p) - 2):
        for t in np.arange(steps) / steps:
            a, b, c, d = p[i - 1 : i + 3]
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    return np.array([*out, p[-2]])


class Track:
    """A path you can ask for a point and a heading by distance."""

    def __init__(self, points):
        self.p = path(points)
        self.s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(self.p, axis=0), axis=1))])
        self.length = self.s[-1]

    def at(self, s):
        """Extends straight beyond both ends."""
        if s < 0:
            return self.p[0] + unit(self.p[1] - self.p[0]) * s
        if s > self.length:
            return self.p[-1] + unit(self.p[-1] - self.p[-2]) * (s - self.length)
        return np.array([np.interp(s, self.s, self.p[:, k]) for k in range(3)])

    def heading(self, s, reach=0.5):
        return unit(self.at(s + reach) - self.at(s - reach))

    def side(self, s, right=0.0, up=0.0):
        h = self.heading(s)
        return self.at(s) + unit(np.cross(h, (0, 0, 1))) * right + vec(0, 0, up)

    def offset(self, right=0.0, up=0.0, step=None, start=0, end=None):
        end = self.length if end is None else end
        n = max(2, int(math.ceil((end - start) / (step or 2))) + 1)
        return np.array([self.side(s, right, up) for s in np.linspace(start, end, n)])


# ------------------------------------------------------------------ mesh

_SIGNS = np.array([(x, y, z) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)], float)


def _chamfer_template():
    """Corner, axis -> vertex. The vertex lies on the face of `axis` and is pulled in on the other two."""
    index = lambda c, a: c * 3 + a
    faces = []
    corner = lambda x, y, z: (x > 0) + 2 * (y > 0) + 4 * (z > 0)
    for a in range(3):
        b, c = (a + 1) % 3, (a + 2) % 3
        for s in (-1, 1):
            loop = []
            for sb, sc in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                sign = [0, 0, 0]
                sign[a], sign[b], sign[c] = s, sb, sc
                loop.append(index(corner(*sign), a))
            faces.append(loop if s > 0 else loop[::-1])
        for sb in (-1, 1):
            for sc in (-1, 1):
                lo, hi = [0, 0, 0], [0, 0, 0]
                lo[a], hi[a] = -1, 1
                lo[b] = hi[b] = sb
                lo[c] = hi[c] = sc
                l, h = corner(*lo), corner(*hi)
                quad = [index(l, b), index(h, b), index(h, c), index(l, c)]
                faces.append(quad if sb * sc < 0 else quad[::-1])
    tris = []
    for n, s in enumerate(_SIGNS):
        t = [index(n, 0), index(n, 1), index(n, 2)]
        tris.append(t if s.prod() > 0 else t[::-1])
    return np.array(faces), np.array(tris)


_CHAMFER = _chamfer_template()
_BOX = np.array([(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (1, 3, 7, 5), (3, 2, 6, 7), (2, 0, 4, 6)])


class Mesh:
    """Collects shapes into one mesh, with a material per face, UVs in meters and a random `vary` value per shape."""

    def __init__(self, name, seed=1):
        self.name = name
        self.rng = np.random.default_rng(seed)
        self.v, self.loops, self.sizes, self.m, self.s, self.uvs, self.r = [], [], [], [], [], [], []
        self.count = 0
        self.names = []
        self.matrix = np.eye(4)

    def at(self, x=0, y=0, z=0, **turn):
        """Set the transform for the shapes that follow. Pass a matrix or a place()."""
        self.matrix = np.array(x if isinstance(x, (Matrix, np.ndarray)) else place(x, y, z, **turn))
        return self

    def add(self, verts, faces, mat, uv=None, smooth=False, vary=None):
        verts = np.asarray(verts, float).reshape(-1, 3)
        verts = verts @ self.matrix[:3, :3].T + self.matrix[:3, 3]
        groups = [faces] if isinstance(faces, np.ndarray) else ([np.asarray(faces)] if len({len(f) for f in faces}) == 1 else [np.asarray([f]) for f in faces])
        if mat not in self.names:
            self.names.append(mat)
        vary = self.rng.random() if vary is None else vary
        for g in groups:
            if not len(g):
                continue
            flat = g.reshape(-1)
            self.loops.append(flat + self.count)
            self.sizes.append(np.full(len(g), g.shape[1]))
            self.m.append(np.full(len(g), self.names.index(mat)))
            self.s.append(np.full(len(g), smooth))
            self.uvs.append(np.full((len(flat), 2), np.nan) if uv is None else np.asarray(uv, float)[flat])
            self.r.append(np.full(len(g), vary) if np.isscalar(vary) else np.asarray(vary))
        self.v.append(verts)
        self.count += len(verts)
        return self

    # ---------------------------------------------------------- shapes

    def boxes(self, centers, sizes, mat, bevel=0.0, rot=None, vary=None, taper=1.0):
        centers = np.asarray(centers, float).reshape(-1, 3)
        half = np.broadcast_to(np.asarray(sizes, float), centers.shape) / 2
        n = len(centers)
        vary = self.rng.random(n) if vary is None else np.broadcast_to(vary, n)
        if bevel:
            b = np.minimum(bevel, half.min(1) * 0.9)
            pull = 1 - np.eye(3)
            v = (_SIGNS[None, :, None, :] * (half[:, None, None, :] - pull[None, None] * b[:, None, None, None])).reshape(n, 24, 3)
            faces = [t[None] + np.arange(n)[:, None, None] * 24 for t in _CHAMFER]
        else:
            v = _SIGNS[None] * half[:, None]
            faces = [_BOX[None] + np.arange(n)[:, None, None] * 8]
        if taper != 1:
            v[..., :2] *= np.where(v[..., 2:] > 0, taper, 1)
        if rot is not None:
            v = v @ np.asarray(rot).T
        v = v + centers[:, None]
        base = v.reshape(-1, 3)
        for f in faces:
            self.add(base if f is faces[0] else np.empty((0, 3)), (f if f is faces[0] else f - len(base)).reshape(-1, f.shape[-1]), mat, vary=np.repeat(vary, f.shape[1]))
        return self

    def box(self, center, size, mat, bevel=0.0, rz=0.0, rot=None, vary=None, taper=1.0):
        if rz:
            rot = np.array(Matrix.Rotation(rz, 3, "Z"))
        return self.boxes([center], [size], mat, bevel, rot, vary, taper)

    def slab(self, x0, x1, y0, y1, z0, z1, mat, bevel=0.0, **kw):
        """A box by its limits."""
        return self.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), mat, bevel, **kw)

    def beam(self, a, b, w, h, mat, bevel=0.0, up=(0, 0, 1), extend=0.0):
        a, b = np.asarray(a, float), np.asarray(b, float)
        d = b - a
        return self.box((a + b) / 2, (w, np.linalg.norm(d) + extend, h), mat, bevel, rot=frame(d, up))

    def sweep(self, points, section, mat, closed=True, caps=True, up=(0, 0, 1), smooth=False, uv=None):
        """Move a section of (right, up) points along a path. Corners are mitered."""
        p, section = path(points), np.asarray(section, float).reshape(-1, 2)
        n, k = len(p), len(section)
        d = np.diff(p, axis=0)
        d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12
        ring = []
        for i in range(n):
            a, b = d[max(i - 1, 0)], d[min(i, n - 2)]
            t = unit(a + b)
            r = np.cross(t, up)
            r = unit(r) if np.linalg.norm(r) > 1e-6 else vec(1, 0, 0)
            u = np.cross(r, t)
            miter = 1 / max(0.35, float(t @ b))
            ring.append(p[i] + section[:, :1] * r * miter + section[:, 1:] * u)
        verts = np.concatenate(ring)
        edges = k if closed else k - 1
        i, j = np.meshgrid(np.arange(n - 1), np.arange(edges), indexing="ij")
        a, b = (i * k + j).ravel(), (i * k + (j + 1) % k).ravel()
        self.add(verts, np.stack([a, a + k, b + k, b], 1), mat, smooth=smooth, uv=uv)
        if caps and closed:
            self.add(ring[0], [tuple(range(k))], mat).add(ring[-1], [tuple(range(k))[::-1]], mat)
        return self

    def rect(self, points, w, h, mat, **kw):
        """Sweep a w by h rectangle, centered on the path."""
        return self.sweep(points, [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)], mat, **kw)

    def ibeam(self, points, w, h, mat, t=0.03, **kw):
        x, y, s = w / 2, h / 2, t / 2
        return self.sweep(points, [(-x, -y), (x, -y), (x, t - y), (s, t - y), (s, y - t), (x, y - t), (x, y), (-x, y), (-x, y - t), (-s, y - t), (-s, t - y), (-x, t - y)], mat, **kw)

    def tube(self, points, radius, mat, sides=12, caps=True, smooth=True, vary=None):
        """A round pipe. UVs run around it in meters, then along it."""
        p = path(points)
        n = len(p)
        radius = np.broadcast_to(np.asarray(radius, float), n)
        t = np.gradient(p, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
        side = np.zeros((n, 3))
        s = np.array(Vector(t[0]).orthogonal().normalized())
        if abs(t[0][2]) < 0.9:
            s = unit(np.cross(t[0], (0, 0, 1)))
        for i in range(n):
            s = unit(s - t[i] * (s @ t[i]))
            side[i] = s
        up = np.cross(t, side)
        a = np.linspace(0, TAU, sides + 1)
        ring = side[:, None] * np.cos(a)[None, :, None] + up[:, None] * np.sin(a)[None, :, None]
        v = p[:, None] + ring * radius[:, None, None]
        along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
        uv = np.stack(np.broadcast_arrays((a * radius.max())[None], along[:, None]), -1)
        k = sides + 1
        i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing="ij")
        q = (i * k + j).ravel()
        vary = self.rng.random() if vary is None else vary
        self.add(v, np.stack([q, q + 1, q + k + 1, q + k], 1), mat, uv.reshape(-1, 2), smooth, vary)
        if caps:
            self.add(v[0, :-1], [tuple(range(sides))[::-1]], mat, vary=vary).add(v[-1, :-1], [tuple(range(sides))], mat, vary=vary)
        return self

    def rod(self, a, b, radius, mat, sides=6, **kw):
        return self.tube([a, b], radius, mat, sides, **kw)

    def lathe(self, profile, mat, sides=32, center=(0, 0, 0), smooth=True, arc=(0, TAU)):
        """Spin (radius, z) pairs around Z."""
        prof = np.asarray(profile, float)
        a = np.linspace(*arc, sides + 1)
        v = np.stack([prof[:, None, 0] * np.cos(a), prof[:, None, 0] * np.sin(a), np.broadcast_to(prof[:, None, 1], (len(prof), sides + 1))], -1) + np.asarray(center)
        along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))])
        uv = np.stack(np.broadcast_arrays((a * prof[:, 0].max())[None], along[:, None]), -1)
        k = sides + 1
        i, j = np.meshgrid(np.arange(len(prof) - 1), np.arange(sides), indexing="ij")
        q = (i * k + j).ravel()
        return self.add(v, np.stack([q, q + 1, q + k + 1, q + k], 1), mat, uv.reshape(-1, 2), smooth)

    def ball(self, center, size, mat, sides=10, rings=6, **kw):
        s = np.broadcast_to(np.asarray(size, float), 3)
        t = np.linspace(0.02, math.pi - 0.02, rings + 1)
        a = np.linspace(0, TAU, sides + 1)
        v = np.stack([np.sin(t)[:, None] * np.cos(a), np.sin(t)[:, None] * np.sin(a), np.broadcast_to(np.cos(t)[:, None], (rings + 1, sides + 1))], -1) * s + np.asarray(center)
        i, j = np.meshgrid(np.arange(rings), np.arange(sides), indexing="ij")
        q = (i * (sides + 1) + j).ravel()
        return self.add(v, np.stack([q, q + sides + 1, q + sides + 2, q + 1], 1), mat, smooth=True, **kw)

    def plate(self, outline, a, b, mat, smooth_rim=False):
        """Extrude a 2D outline (x, z) from y = a to y = b."""
        o = np.asarray(outline, float)
        n = len(o)
        v = np.concatenate([np.stack([o[:, 0], np.full(n, y), o[:, 1]], 1) for y in (a, b)])
        j = np.arange(n)
        k = (j + 1) % n
        self.add(v, np.stack([j, j + n, k + n, k], 1), mat, smooth=smooth_rim)
        return self.add(v, [tuple(j), tuple(j[::-1] + n)], mat)

    def holed(self, x0, x1, z0, z1, hole, mat, y=0.0, depth=0.2, reveal=None):
        """A wall panel that faces -Y with a window or door cut out, and the sides of the opening. `hole` is a star-shaped (x, z) outline."""
        hole = np.asarray(hole, float)
        c = np.array([(hole[:, 0].min() + hole[:, 0].max()) / 2, (hole[:, 1].min() + hole[:, 1].max()) / 2])
        corners = np.array([(x0, z0), (x1, z0), (x1, z1), (x0, z1)])
        rel = hole - c
        angles = np.concatenate([np.arctan2(rel[:, 1], rel[:, 0]), np.arctan2(corners[:, 1] - c[1], corners[:, 0] - c[0])])
        angles = np.unique(np.round(np.mod(angles, TAU), 6))
        inner = np.array([_cast(rel, a) for a in angles]) + c
        d = np.stack([np.cos(angles), np.sin(angles)], 1)
        with np.errstate(divide="ignore", invalid="ignore"):
            tx = np.where(d[:, 0] > 1e-9, (x1 - c[0]) / d[:, 0], np.where(d[:, 0] < -1e-9, (x0 - c[0]) / d[:, 0], np.inf))
            tz = np.where(d[:, 1] > 1e-9, (z1 - c[1]) / d[:, 1], np.where(d[:, 1] < -1e-9, (z0 - c[1]) / d[:, 1], np.inf))
        outer = c + d * np.minimum(tx, tz)[:, None]
        n = len(angles)
        up = lambda p, yy: np.stack([p[:, 0], np.full(n, yy), p[:, 1]], 1)
        j = np.arange(n)
        k = (j + 1) % n
        vary = self.rng.random()
        self.add(np.concatenate([up(outer, y), up(inner, y)]), np.stack([j, k, k + n, j + n], 1), mat, vary=vary)
        self.add(np.concatenate([up(inner, y), up(inner, y + depth)]), np.stack([j, k, k + n, j + n], 1), reveal or mat, vary=vary)
        return self

    def grid(self, points, mat, uv=None, smooth=True, vary=None):
        """A sheet from an (n, m, 3) array of points."""
        p = np.asarray(points, float)
        n, m = p.shape[:2]
        i, j = np.meshgrid(np.arange(n - 1), np.arange(m - 1), indexing="ij")
        a = (i * m + j).ravel()
        return self.add(p, np.stack([a, a + m, a + m + 1, a + 1], 1), mat, None if uv is None else np.asarray(uv).reshape(-1, 2), smooth, vary)

    def copies(self, other, matrices):
        """Merge many copies of another mesh, before either is built."""
        v = np.concatenate(other.v)
        for m in matrices:
            m = np.array(m)
            keep, self.matrix = self.matrix, self.matrix @ m
            base = self.count
            self.v.append(v @ self.matrix[:3, :3].T + self.matrix[:3, 3])
            self.count += len(v)
            self.matrix = keep
            shift = self.rng.random()
            for loops, sizes, mats, smooth, uvs, r in zip(other.loops, other.sizes, other.m, other.s, other.uvs, other.r):
                name = other.names[mats[0]]
                if name not in self.names:
                    self.names.append(name)
                self.loops.append(loops + base)
                self.sizes.append(sizes)
                self.m.append(np.full(len(sizes), self.names.index(name)))
                self.s.append(smooth)
                self.uvs.append(uvs)
                self.r.append(np.mod(r + shift, 1))
        return self

    # ---------------------------------------------------------- output

    def data(self):
        """The finished bpy mesh. Build it once and place it as often as you like."""
        from materials import material

        v = np.concatenate(self.v)
        loops, sizes = np.concatenate(self.loops), np.concatenate(self.sizes)
        start = np.concatenate([[0], np.cumsum(sizes)[:-1]])
        uv = np.concatenate(self.uvs)
        mesh = bpy.data.meshes.new(self.name)
        mesh.vertices.add(len(v))
        mesh.vertices.foreach_set("co", v.ravel())
        mesh.loops.add(len(loops))
        mesh.loops.foreach_set("vertex_index", loops)
        mesh.polygons.add(len(sizes))
        mesh.polygons.foreach_set("loop_start", start)
        mesh.polygons.foreach_set("loop_total", sizes)
        mesh.polygons.foreach_set("material_index", np.concatenate(self.m))
        # UVs in meters for faces that did not bring their own.
        face = np.repeat(np.arange(len(sizes)), sizes)
        p = v[loops]
        following = np.arange(len(loops)) + 1
        last = start + sizes - 1
        following[last] = start
        normal = np.zeros((len(sizes), 3))
        cross = np.cross(p, p[following])
        for k in range(3):
            normal[:, k] = np.bincount(face, cross[:, k], len(sizes))
        normal /= np.linalg.norm(normal, axis=1, keepdims=True) + 1e-12
        nf = normal[face]
        flat = np.abs(nf[:, 2]) > 0.8
        t = np.stack([-nf[:, 1], nf[:, 0], np.zeros(len(nf))], 1)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-12
        b = np.cross(nf, t)
        auto = np.stack([np.where(flat, p[:, 0], (p * t).sum(1)), np.where(flat, p[:, 1], (p * b).sum(1))], 1)
        uv = np.where(np.isnan(uv), auto, uv)
        layer = mesh.uv_layers.new(name="UVMap")
        layer.data.foreach_set("uv", uv.astype(np.float32).ravel())
        mesh.attributes.new("vary", "FLOAT", "FACE").data.foreach_set("value", np.concatenate(self.r).astype(np.float32))
        for name in self.names:
            mesh.materials.append(material(name))
        mesh.update(calc_edges=True)
        mesh.polygons.foreach_set("use_smooth", np.concatenate(self.s))
        return mesh

    def build(self, matrix=None):
        return put(self.data(), matrix)


def put(mesh, matrix=None, name=None):
    obj = bpy.data.objects.new(name or mesh.name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    if matrix is not None:
        obj.matrix_world = matrix if isinstance(matrix, Matrix) else Matrix(matrix.tolist())
    return obj


def _cast(poly, angle):
    """Where a ray from the origin leaves a polygon."""
    d = np.array([math.cos(angle), math.sin(angle)])
    a, b = poly, np.roll(poly, -1, axis=0)
    e = b - a
    den = d[0] * e[:, 1] - d[1] * e[:, 0]
    with np.errstate(divide="ignore", invalid="ignore"):
        t = (a[:, 0] * e[:, 1] - a[:, 1] * e[:, 0]) / den
        s = (a[:, 0] * d[1] - a[:, 1] * d[0]) / den
    ok = (np.abs(den) > 1e-12) & (s >= -1e-6) & (s <= 1 + 1e-6) & (t > 0)
    return d * t[ok].min()


# ------------------------------------------------------------------ outlines


def rect_outline(x0, x1, z0, z1, radius=0.0, steps=5):
    if not radius:
        return [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
    out = []
    for cx, cz, a in ((x1 - radius, z0 + radius, -90), (x1 - radius, z1 - radius, 0), (x0 + radius, z1 - radius, 90), (x0 + radius, z0 + radius, 180)):
        for i in range(steps + 1):
            b = math.radians(a + 90 * i / steps)
            out.append((cx + math.cos(b) * radius, cz + math.sin(b) * radius))
    return out


def arch_outline(x0, x1, z0, z1, rise=None, steps=14):
    """A window with an arched head. A rise of half the width gives a round arch."""
    w = x1 - x0
    rise = w / 2 if rise is None else rise
    r = (w * w / 4 + rise * rise) / (2 * rise)
    a = math.asin(min(1, w / 2 / r))
    out = [(x0, z0), (x1, z0)]
    for i in range(steps + 1):
        b = a - 2 * a * i / steps
        out.append(((x0 + x1) / 2 + r * math.sin(b), z1 - r + r * math.cos(b)))
    return out
