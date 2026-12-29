"""Small mesh-building helpers on top of bpy. Units are metres, Z is up, +Y is forward."""

import math
import random
import zlib

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

PALETTE = {
    "livery": "#8f1d1c",
    "livery_dark": "#3b1213",
    "livery_line": "#cbb994",
    "roof": "#55585a",
    "brick": "#6b4a3e",
    "brick_dark": "#40383a",
    "brick_red": "#6b4a3e",
    "girder": "#1f3b40",
    "stucco": "#9c9282",
    "orange": "#c8701c",
    "zinc": "#8a9092",
    "grating": "#504b45",
    "render": "#9b9184",
    "pane": "#1c2529",
    "rooflight": "#1a1f20",
    "rooflight_dark": "#1a1f20",
    "concrete": "#f3ece0",
    "concrete_dark": "#c9c3d2",
    "shell": "#f3ece0",
    "slab": "#fbf5e8",
    "steel": "#2f2a3d",
    "frame": "#3a3146",
    "pine": "#1f8f7d",
    "blossom": "#d4409c",
    "trunk": "#6a5590",
    "window": "#ffc987",
    "glaze": "#557468",
    "corrugated": "#5f6160",
    "hall": "#ffc987",
    "glass": "#7f8fd0",
    "lamp": "#ffe2ae",
    "carriage": "#ff9d3c",
    "lining": "#c98f4c",
    "rope": "#a88a55",
    "bellflower": "#efe6d2",
    "polished": "#a9adb0",
    "crystal": "#cfe0ea",
    "ceramic": "#f7f0e2",
    "brass": "#b9824a",
    "dial": "#ffffff",
    "flange": "#b9824a",
    "mark": "#ffffff",
    "solar": "#ffd9a0",
    "awning": "#c2334f",
    "awning_gold": "#eaa24a",
    "coral": "#ff7a55",
    "purple": "#5b3b8c",
    "glove": "#332d3d",
    "glove_light": "#554c60",
    "indigo": "#33357c",
    "cream": "#eedfc7",
    "ink": "#17131f",
    "gull": "#c9c6bd",
    "gull_back": "#7d858c",
    "gull_bill": "#b98a2c",
    "skin": "#c47a52",
    "skin_dark": "#7d4a3a",
    "nail": "#cb8660",
    "jacket": "#5a5160",
    "trousers": "#3d3b4f",
    "brow": "#2b45d4",
    "iris": "#9a5a26",
    "mouth": "#7a1f33",
    "teal": "#2fb3a4",
    "teal_cloth": "#2fb3a4",
    "tile": "#2a9c98",
    "leaf": "#7cc36a",
    "rail": "#ffb066",
    "ring_iron": "#23272b",
    "wood": "#7b4a3c",
    "canopy": "#4b5a2c",
    "canopy_dark": "#33452a",
    "canopy_dry": "#6b6a3a",
    "canopy_pink": "#9a5a6c",
    "cliff": "#77736b",
    "limestone": "#b3a68c",
    "ashlar": "#8f8371",
    "gravel": "#8a7f6c",
    "drystone": "#7d7565",
    "roof_tiles": "#7c5646",
    "hill_shutter": "#4b5c48",
    "hill_wall": "#c2b294",
    "harlequin": "#ffffff",
}
EMISSIVE = {"window", "lamp"}


PALETTE["close_steel"] = PALETTE["steel"]
PALETTE["close_flange"] = PALETTE["flange"]


def _linear(channel):
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    rgb = [_linear(int(PALETTE[name][i : i + 2], 16) / 255) for i in (1, 3, 5)]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = 0.8
    if name in EMISSIVE:
        bsdf.inputs["Emission Color"].default_value = (*rgb, 1)
        bsdf.inputs["Emission Strength"].default_value = 1
    if name == "harlequin":
        node = mat.node_tree.nodes.new("ShaderNodeTexImage")
        node.image = _harlequin_image()
        mat.node_tree.links.new(node.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


def _harlequin_image(size=256):
    image = bpy.data.images.new("harlequin", size, size)
    dark = [int(PALETTE["ink"][i : i + 2], 16) / 255 + 0.05 for i in (1, 3, 5)]
    light = [int(PALETTE["cream"][i : i + 2], 16) / 255 for i in (1, 3, 5)]
    pixels = []
    for y in range(size):
        for x in range(size):
            u, v = (x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5
            pixels += [*(light if abs(u) + abs(v) < 0.5 else dark), 1]
    image.pixels = pixels
    image.pack()
    return image


def swell(mat):
    """How much thicker boxes of a material are on every side, in meters. Where a sill meets the brick below a window, one of them has to lie in front, or they flicker."""
    return 0 if "brick" in mat else 0.001 * (1 + zlib.crc32(mat.encode()) % 12)


class Part:
    """Collects primitives into one mesh object with a material per face."""

    def __init__(self, name):
        self.name = name
        self.verts, self.faces, self.mats, self.smooth, self.uvs = [], [], [], [], []
        self.glows = []
        self.matrix = Matrix()

    def emit(self, pos, radius=2.6, power=1.0, facing=None):
        """A warm light source on this model, baked per vertex into `COLOR_0` at build time."""
        p = self.matrix @ Vector(pos)
        n = (self.matrix.to_3x3() @ Vector(facing)).normalized() if facing else None
        self.glows.append((p, radius, power, n))
        return self

    def at(self, x=0, y=0, z=0, rz=0, rx=0, ry=0, scale=1):
        """Set the transform for the primitives that follow."""
        self.matrix = (
            Matrix.Translation((x, y, z))
            @ Matrix.Rotation(rz, 4, "Z")
            @ Matrix.Rotation(ry, 4, "Y")
            @ Matrix.Rotation(rx, 4, "X")
            @ Matrix.Scale(scale, 4)
        )
        return self

    def add(self, verts, faces, mat, smooth=False, uvs=None):
        """`mat` is one material, or a list with one per face."""
        base = len(self.verts)
        self.verts += [self.matrix @ Vector(v) for v in verts]
        for n, face in enumerate(faces):
            self.faces.append([base + i for i in face])
            self.mats.append(mat[n] if isinstance(mat, list) else mat)
            self.smooth.append(smooth)
            self.uvs.append([uvs[i] if uvs else (0, 0) for i in face])
        return self

    def box(self, center, size, mat, taper=1.0):
        cx, cy, cz = center
        x, y, z = (s / 2 + swell(mat) for s in size)
        verts = [
            (cx + sx * x * k, cy + sy * y * k, cz + sz * z)
            for sz, k in ((-1, 1), (1, taper))
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))
        ]
        faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        return self.add(verts, faces, mat)

    def tube(self, path, radius, mat, sides=12, caps=True, smooth=True, uv_scale=(1, 1), seam=None):
        """Sweep a circle along a path. `radius` is a number or one number per point. `seam` is the way the seam faces, where a crease shows."""
        path = [Vector(p) for p in path]
        radii = radius if isinstance(radius, (list, tuple)) else [radius] * len(path)
        verts, uvs, faces = [], [], []
        side = None
        length = 0
        for i, point in enumerate(path):
            tangent = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if side is None:
                side = Vector(seam) if seam else tangent.orthogonal().normalized()
            side = (side - tangent * side.dot(tangent)).normalized()
            up = tangent.cross(side)
            length += (point - path[i - 1]).length if i else 0
            for j in range(sides + 1):
                a = 2 * math.pi * j / sides
                verts.append(point + (side * math.cos(a) + up * math.sin(a)) * radii[i])
                uvs.append((j / sides * uv_scale[0], length * uv_scale[1]))
        ring = sides + 1
        for i in range(len(path) - 1):
            for j in range(sides):
                a = i * ring + j
                faces.append((a, a + 1, a + ring + 1, a + ring))
        self.add(verts, faces, mat, smooth, uvs)
        if caps:
            self.add(verts[:sides][::-1], [tuple(range(sides))], mat)
            self.add(verts[-ring:-1], [tuple(range(sides))], mat)
        return self

    def spray(self, root, tip, across, mat, leaf=0.1):
        """Two folded ranks of leaves with the stem down the middle."""
        fold = (tip - root).cross(across).normalized() * across.length * 0.32
        verts = [at + across * k + fold * abs(k) for at in (root, tip) for k in (-1, 0, 1)]
        # UV units are leaf lengths from the midrib and pairs of sprigs along it.
        pairs = max(1, round((tip - root).length / (2 * leaf)))
        self.add(verts, [(0, 1, 4, 3), (1, 2, 5, 4)], mat, False,
                 [(x * across.length / leaf, y) for y in (0, pairs) for x in (-1, 0, 1)])

    def main(self, path, radius, mat, joints, sides=20, seam=None):
        """A length of pipe that knows its joints: the first texture coordinate is 1 plus the distance to the nearest one, where soot and rust gather."""
        path, joints = [Vector(p) for p in path], [Vector(p) for p in joints]
        points = [path[0]]
        for a, b in zip(path, path[1:]):
            way = b - a
            stops = sorted((j - a).dot(way) / way.dot(way) for j in joints if (j - a).cross(way).length < 0.01 * way.length)
            stops += [(s + t) / 2 for s, t in zip(stops, stops[1:])]
            points += [a + way * t for t in sorted(stops) if 0.02 < t < 0.98] + [b]
        self.tube(points, radius, mat, sides, caps=False, seam=seam)
        near = [1 + min((p - j).length for j in joints) for p in points]
        for n in range(len(points) - 1):
            for face in self.uvs[len(self.uvs) - (len(points) - 1 - n) * sides:][:sides]:
                for i, k in enumerate((n, n, n + 1, n + 1)):
                    face[i] = (near[k], face[i][1])

    def beam(self, a, b, width, mat):
        """A square beam between two points."""
        return self.tube([a, b], width / math.sqrt(2), mat, sides=4, smooth=False)

    def swing_ring(self, z, radius, brick, foot, foot_brick, angles):
        """The ring around a tall chimney that Pom holds, `radius` out at height `z`. On each of `angles` an arm carries it from the brick,
        which is `brick` out there, and a strut from a band at height `foot`, where it is `foot_brick` out. `game/world/rings.ts` has the holds."""
        circle = lambda r, h: [(r * math.cos(math.tau * i / 48), r * math.sin(math.tau * i / 48), h) for i in range(49)]
        self.tube(circle(radius, z), 0.075, "ring_iron", 8, caps=False)
        for r, h in ((brick, z), (foot_brick, foot)):
            self.tube(circle(r + 0.025, h), 0.05, "iron", 6, caps=False)
        for a in angles:
            x, y = math.cos(a), math.sin(a)
            at = lambda r, h: (x * r, y * r, h)
            self.beam(at(brick - 0.03, z), at(radius - 0.06, z), 0.11, "iron")
            self.beam(at(foot_brick - 0.03, foot), at(radius - 0.1, z - 0.04), 0.09, "iron")
            self.beam(at(brick + 0.04, z - 0.2), at(brick + 0.04, z + 0.16), 0.13, "iron")
            # A collar around the ring at the end of the arm.
            side = lambda d: (x * radius - y * d, y * radius + x * d, z)
            self.tube([side(-0.1), side(0.1)], 0.11, "iron", 8)
        return self

    def blob(self, center, size, mat, bumps=0.0, freq=1.0, seed=0, rings=10, sides=16, smooth=True):
        """An ellipsoid with optional noise, for foliage, heads and rocks."""
        c, s = Vector(center), Vector(size)
        verts, faces = [], []
        for i in range(rings + 1):
            lat = math.pi * i / rings
            for j in range(sides):
                lon = 2 * math.pi * j / sides
                d = Vector((math.sin(lat) * math.cos(lon), math.sin(lat) * math.sin(lon), math.cos(lat)))
                k = 1 + bumps * noise.noise(d * freq + Vector((seed * 7.3, seed * 1.7, 0)))
                verts.append((c.x + d.x * s.x * k, c.y + d.y * s.y * k, c.z + d.z * s.z * k))
        for i in range(rings):
            for j in range(sides):
                a, b = i * sides + j, i * sides + (j + 1) % sides
                faces.append((a, a + sides, b + sides, b))
        return self.add(verts, faces, mat, smooth)

    def stone(self, center, size, mat, seed=0, cuts=12, worn=0.03, uv=None):
        """A block that has split along flat planes, with edges worn by `worn`. `size` is from the middle out, and `uv` maps a height from 0 to 1 to a UV."""
        rng, s = random.Random(seed), Vector(size)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=2)
        bmesh.ops.scale(bm, vec=s, verts=bm.verts)
        for _ in range(cuts):
            way = Vector((rng.gauss(0, 1), rng.gauss(0, 1), abs(rng.gauss(0, 0.7)))).normalized()  # the foot stays whole, and stands in the ground
            reach = Vector((way.x * s.x, way.y * s.y, way.z * s.z)).length * rng.uniform(0.82, 1.08)
            cut = bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=way * reach, plane_no=way, clear_outer=True)
            edges = [e for e in cut["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
            if len(edges) > 2:
                bmesh.ops.contextual_create(bm, geom=edges)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=min(s) * 0.06)
        if worn:
            bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(s) * worn * 2, segments=1, affect="EDGES", clamp_overlap=True)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.verts.index_update()
        verts = [v.co + Vector(center) for v in bm.verts]
        faces = [[v.index for v in f.verts] for f in bm.faces]
        uvs = [uv(0.5 + v.co.z / s.z / 2) for v in bm.verts] if uv else None
        bm.free()
        return self.add(verts, faces, mat, uvs=uvs)

    def build(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.verts, [], self.faces)
        names = list(dict.fromkeys(self.mats))
        for name in names:
            mesh.materials.append(material(name))
        layer = mesh.uv_layers.new(name="UVMap")
        for polygon, mat, smooth, uvs in zip(mesh.polygons, self.mats, self.smooth, self.uvs):
            polygon.material_index = names.index(mat)
            polygon.use_smooth = smooth
            for loop, uv in zip(polygon.loop_indices, uvs):
                layer.data[loop].uv = uv
        if self.glows:
            mesh.update()
            skip = {"amber", "amber_dim", "hearth", "lantern", "lamp", "hall", "window", "skylight", "night"}
            colors = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
            verts = [v.co for v in mesh.vertices]
            for polygon, mat in zip(mesh.polygons, self.mats):
                if mat in skip:
                    for loop in polygon.loop_indices:
                        colors.data[loop].color = (0.0, 0.0, 0.0, 1.0)
                    continue
                fn = polygon.normal
                for loop in polygon.loop_indices:
                    v = verts[mesh.loops[loop].vertex_index]
                    warm = 0.0
                    for ep, radius, power, facing in self.glows:
                        to = ep - v
                        d = to.length
                        if d >= radius:
                            continue
                        fall = (1.0 - d / radius) ** 2
                        if d > 1e-4:
                            td = to / d
                            wrap = max(0.0, fn.dot(td) * 0.72 + 0.28)
                            forward = max(0.0, (-td).dot(facing) * 0.65 + 0.35) if facing else 1.0
                        else:
                            wrap, forward = 1.0, 1.0
                        warm += power * fall * wrap * forward
                    c = min(1.0, warm * 0.5)
                    colors.data[loop].color = (c, c, c, 1.0)
        mesh.validate()
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        return obj


def bezier(a, b, c, d, steps=10):
    a, b, c, d = map(Vector, (a, b, c, d))
    out = []
    for i in range(steps + 1):
        t = i / steps
        out.append(a * (1 - t) ** 3 + b * 3 * t * (1 - t) ** 2 + c * 3 * t * t * (1 - t) + d * t**3)
    return out


def rounded_path(points, radius, steps=6):
    """A polyline with its corners rounded, for pipework."""
    pts = [Vector(p) for p in points]
    out = [pts[0]]
    for prev, corner, nxt in zip(pts, pts[1:], pts[2:]):
        a = corner + (prev - corner).normalized() * radius
        b = corner + (nxt - corner).normalized() * radius
        for i in range(steps + 1):
            t = i / steps
            out.append(a * (1 - t) ** 2 + corner * 2 * t * (1 - t) + b * t * t)
    return [*out, pts[-1]]


def person(part, x, y, z, rz=0, sitting=False, seed=0, scale=1.0):
    """A simple painted figure, about 1.75 m tall."""
    rng = random.Random(seed)
    top = rng.choice(["cream", "indigo", "awning", "jacket", "teal_cloth", "awning_gold", "purple", "cream"])
    legs = rng.choice(["indigo", "glove", "jacket", "steel"])
    skin = rng.choice(["skin", "skin_dark", "skin"])
    part.at(x, y, z, rz=rz, scale=scale)
    hip = 0.5 if sitting else 0.9
    for side in (-1, 1):
        if sitting:
            part.tube([(side * 0.1, 0, hip), (side * 0.11, 0.42, hip), (side * 0.11, 0.45, 0.05)], [0.09, 0.08, 0.055], legs, 7)
        else:
            stride = side * 0.05
            part.tube([(side * 0.09, 0, hip), (side * 0.1, stride * 0.7 + 0.05, 0.48), (side * 0.1, stride, 0.03)], [0.1, 0.08, 0.055], legs, 7)
        reach = rng.uniform(0.1, 0.35)
        part.tube([(side * 0.19, 0, hip + 0.5), (side * 0.26, 0.05, hip + 0.24), (side * 0.2, reach, hip + rng.uniform(0.05, 0.3))], [0.065, 0.055, 0.04], top, 7)
    part.tube([(0, 0, hip - 0.05), (0, 0, hip + 0.2), (0, 0.01, hip + 0.45), (0, 0.01, hip + 0.57)], [0.15, 0.15, 0.2, 0.09], top, 9)
    part.tube([(0, 0.01, hip + 0.55), (0, 0.02, hip + 0.68)], 0.05, skin, 7)
    part.blob((0, 0.03, hip + 0.77), (0.095, 0.11, 0.13), skin, rings=8, sides=10)
    part.blob((0, -0.01, hip + 0.81), (0.115, 0.12, 0.13), "ink", bumps=0.3, freq=2, seed=seed, rings=7, sides=9)
    part.at()
