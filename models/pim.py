"""Pim's two arms, and Pom, who rides on the right glove.

Each arm has the wrist at the origin, fingers along +Y and the back of the hand facing +Z.
"""

import math

import bmesh
import bpy
from kit import Part, material
from mathutils import Matrix, Vector, noise

# Knuckle position, segment lengths, base radius, splay (radians). Right hand; the left is mirrored.
FINGERS = {
    "index": ((-0.031, 0.092, 0.004), (0.046, 0.029, 0.024), 0.0125, 0.13),
    "middle": ((-0.009, 0.098, 0.007), (0.051, 0.032, 0.025), 0.0128, 0.03),
    "ring": ((0.013, 0.093, 0.004), (0.047, 0.030, 0.024), 0.0122, -0.08),
    "pinky": ((0.034, 0.083, -0.002), (0.037, 0.023, 0.021), 0.0108, -0.2),
}
# Shoulder to elbow and elbow to wrist. Together they are Pim's whole reach.
UPPER, FOREARM = 0.29, 0.25
THUMB = ((-0.026, 0.026, -0.012), (0.046, 0.036, 0.029), 0.0165)


def finger_chains(mirror):
    chains = {}
    for name, (base, lengths, radius, splay) in FINGERS.items():
        direction = Vector((-math.sin(splay), math.cos(splay), -0.06)).normalized()
        points = [Vector(base)]
        for length in lengths:
            points.append(points[-1] + direction * length)
            direction = (direction + Vector((0, 0, -0.1))).normalized()
        chains[name] = (points, radius)
    points = [Vector(THUMB[0])]
    direction = Vector((-0.72, 0.66, -0.2)).normalized()
    for length in THUMB[1]:
        points.append(points[-1] + direction * length)
        direction = (direction + Vector((0.12, 0.12, 0))).normalized()
    chains["thumb"] = (points, THUMB[2])
    if mirror:
        for points, _ in chains.values():
            for p in points:
                p.x = -p.x
    return chains


def segment_distance(p, a, b):
    ab = b - a
    t = max(0, min(1, (p - a).dot(ab) / ab.length_squared))
    return (p - a - ab * t).length, t


def glove(name, mat, mirror):
    """One continuous glove: capsules and a palm, fused with a voxel remesh."""
    m = -1 if mirror else 1
    part = Part(name)
    chains = finger_chains(mirror)
    for points, radius in chains.values():
        dense, radii = [], []
        for i, (a, b) in enumerate(zip(points, points[1:])):
            for k in range(6):
                t = k / 6
                dense.append(a.lerp(b, t))
                pinch = 1 - 0.1 * math.sin(math.pi * t)
                radii.append(radius * (1 - 0.13 * (i + t)) * pinch)
        dense.append(points[-1])
        radii.append(radius * 0.62)
        part.tube(dense, radii, mat, sides=14)
        part.blob(points[-1], (radius * 0.62,) * 3, mat)
        part.blob(points[0], (radius * 1.12,) * 3, mat)
    part.blob((0.001 * m, 0.052, -0.002), (0.045, 0.060, 0.019), mat, rings=16, sides=24)
    part.blob((0.001 * m, 0.078, 0.000), (0.043, 0.026, 0.017), mat, rings=16, sides=24)
    part.blob((-0.026 * m, 0.036, -0.013), (0.021, 0.036, 0.017), mat, rings=12, sides=20)
    part.tube([(0, -0.05, 0), (0, -0.01, 0), (0, 0.03, 0)], [0.030, 0.029, 0.033], mat, sides=24)
    obj = part.build()

    remesh = obj.modifiers.new("fuse", "REMESH")
    remesh.mode = "VOXEL"
    remesh.voxel_size = 0.0022
    smooth = obj.modifiers.new("smooth", "SMOOTH")
    smooth.iterations = 5
    decimate = obj.modifiers.new("reduce", "DECIMATE")
    decimate.ratio = 0.3
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data = mesh
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.materials.clear()
    for name in (mat, "skin"):
        mesh.materials.append(material(name))
    for polygon in mesh.polygons:
        _, t, i, finger = min((*segment_distance(polygon.center, points[i], points[i + 1]), i, name) for name, (points, _) in chains.items() for i in range(3))
        # The glove is cut off above the middle knuckle.
        polygon.material_index = 1 if i == 2 or (i == 1 and t > (0.1 if finger == "thumb" else 0.45)) else 0
    return obj, chains


def armature(name, chains, extra=()):
    data = bpy.data.armatures.new(name)
    rig = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(label, head, tail, parent=None, roll_to=(0, 0, 1)):
        b = data.edit_bones.new(label)
        b.head, b.tail = head, tail
        b.align_roll(Vector(roll_to))
        b.parent = data.edit_bones[parent] if parent else None

    bone("upper", (0, -FOREARM - UPPER, 0), (0, -FOREARM, 0))
    bone("forearm", (0, -FOREARM, 0), (0, 0, 0), "upper")
    bone("hand", (0, 0, 0), (0, 0.09, 0), "forearm")
    for finger, (points, _) in chains.items():
        for i in range(3):
            parent = f"{finger}_{i}" if i else "hand"
            bone(f"{finger}_{i + 1}", points[i], points[i + 1], parent)
    for args in extra:
        bone(*args)
    bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def skin_glove(obj, rig, chains):
    """Weight each vertex to its nearest finger, blending only along that finger."""
    groups = {b.name: obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
    for v in obj.data.vertices:
        best = min(
            ((segment_distance(v.co, points[i], points[i + 1])[0] - radius * 0.9, name, i)
             for name, (points, radius) in chains.items() for i in range(3)),
        )
        _, name, i = best
        points = chains[name][0]
        _, t = segment_distance(v.co, points[i], points[i + 1])
        weights = {}
        knuckle = (v.co - points[0]).dot((points[1] - points[0]).normalized())
        reach = 0.010
        into = max(0.0, min(1.0, (knuckle + reach) / (2 * reach)))
        near = best[0] < 0.012
        if not near:
            into = 0
        into = into * into * (3 - 2 * into)
        weights["hand"] = 1 - into
        weights[f"{name}_{i + 1}"] = into
        for joint, other in ((t < 0.25 and i > 0, i - 1), (t > 0.75 and i < 2, i + 1)):
            if joint:
                edge = 0.5 - 2 * (t if other < i else 1 - t)
                weights[f"{name}_{other + 1}"] = into * edge
                weights[f"{name}_{i + 1}"] = into * (1 - edge)
        if v.co.y < 0.005:
            k = max(0.0, min(1.0, (0.005 - v.co.y) / 0.03))
            weights = {key: w * (1 - k) for key, w in weights.items()}
            weights["forearm"] = k
        for key, w in weights.items():
            if w > 0.001:
                groups[key].add([v.index], w, "REPLACE")
    parent_to_rig(obj, rig)


def parent_to_rig(obj, rig):
    obj.parent = rig
    obj.modifiers.new("rig", "ARMATURE").object = rig


def bind(obj, rig, bone):
    """Skin every vertex rigidly to one bone."""
    obj.vertex_groups.new(name=bone).add(range(len(obj.data.vertices)), 1, "REPLACE")
    parent_to_rig(obj, rig)


def limb(name, rig, joint, bones, sections, seed, folds=0.07, sides=40, steps=72):
    """Cloth or skin around a two-bone limb that lies along Y and bends at `joint`.

    `sections` lists (y, radius, material) from the far end to the near end. Folds gather at the joint.
    """
    part = Part(name)
    start, end = sections[0][0], sections[-1][0]

    def at(y):
        for (y0, r0, _), (y1, r1, _) in zip(sections, sections[1:]):
            if y <= y1 + 1e-9:
                t = (y - y0) / (y1 - y0) if y1 > y0 else 1
                return r0 + (r1 - r0) * t * t * (3 - 2 * t)
        return sections[-1][1]

    verts, uvs = [], []
    for i in range(steps + 1):
        y = start + (end - start) * i / steps
        gather = 1 + 1.2 * math.exp(-(((y - joint) / 0.05) ** 2))
        for j in range(sides + 1):
            a = 2 * math.pi * j / sides
            p = Vector((math.cos(a), math.sin(a), 0))
            # Broad flat planes with sharp creases between them, like folded card.
            crease = abs(noise.noise(Vector((p.x * 0.9 + seed, y * 15 + p.y * 1.2, p.y * 0.9))))
            wide = noise.noise(Vector((p.x * 0.7 + seed * 3, y * 7 + p.x * 0.8, p.y * 0.7)))
            r = at(y) * (1 + folds * gather * (crease * 1.7 - 0.45) + folds * 0.8 * wide)
            verts.append((p.x * r, y, p.y * r * 0.95))
            uvs.append((j / sides, y))
    ring = sides + 1
    for i in range(steps):
        y = start + (end - start) * (i + 0.5) / steps
        mat = next(m for (y0, _, _), (y1, _, m) in zip(sections, sections[1:]) if y <= y1)
        scale = (5, 11)
        faces = [(j, j + 1, j + ring + 1, j + ring) for j in range(sides)]
        block = verts[i * ring : (i + 2) * ring]
        part.add(block, faces, mat, True, [(u * scale[0], v * scale[1]) for u, v in uvs[i * ring : (i + 2) * ring]])
    obj = part.build()
    # Each strip was added on its own, so weld them back into one surface.
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bm.to_mesh(obj.data)
    bm.free()
    far, near = (obj.vertex_groups.new(name=b) for b in bones)
    for v in obj.data.vertices:
        k = max(0.0, min(1.0, (v.co.y - joint) / 0.09 + 0.5))
        k = k * k * (3 - 2 * k)
        if k < 1:
            far.add([v.index], 1 - k, "REPLACE")
        if k > 0:
            near.add([v.index], k, "REPLACE")
    parent_to_rig(obj, rig)
    return obj


def dress(rig, side, seed):
    """A cropped jacket with its sleeve pushed up over an indigo lining, and a bare forearm."""
    elbow = -FOREARM
    limb(f"skin_{side}", rig, elbow, ("upper", "forearm"), [(-0.19, 0.040, "skin"), (-0.13, 0.0385, "skin"), (-0.05, 0.029, "skin"), (-0.02, 0.0285, "skin")], seed, folds=0.0, steps=24)
    limb(f"lining_{side}", rig, elbow, ("upper", "forearm"), [(-0.22, 0.046, "indigo"), (-0.135, 0.0475, "indigo"), (-0.118, 0.046, "indigo")], seed + 5, folds=0.10, steps=26)
    limb(
        f"sleeve_{side}", rig, elbow, ("upper", "forearm"),
        [(-0.60, 0.086, "harlequin"), (-0.47, 0.070, "harlequin"), (-0.335, 0.064, "harlequin"), (-0.325, 0.065, "cream"),
         (-0.25, 0.060, "jacket"), (-0.185, 0.064, "jacket"), (-0.181, 0.067, "cream"), (-0.150, 0.066, "jacket"), (-0.146, 0.052, "jacket")],
        seed, folds=0.075, steps=110,
    )


def cuff(part, y, radius, width, mat, thickness=0.004):
    """A strap or ring around the forearm."""
    profile = [(-1, 0), (-0.8, 1), (0.8, 1), (1, 0)]
    sides = 32
    verts, faces = [], []
    for px, pr in profile:
        for j in range(sides):
            a = 2 * math.pi * j / sides
            r = radius + pr * thickness
            verts.append((math.cos(a) * r, y + px * width / 2, math.sin(a) * r * 0.94))
    for i in range(len(profile) - 1):
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j))
    part.add(verts, faces, mat)


# ---------------------------------------------------------------- Pom

MASK_W, MASK_TOP, MASK_CHIN = 0.041, 0.047, 0.060


def mask_outline(a):
    x, y = math.cos(a), math.sin(a)
    if y >= 0:
        return Vector((x * MASK_W, y * MASK_TOP))
    jaw = 1 - 0.30 * (-y) ** 1.6
    return Vector((x * MASK_W * jaw, y * MASK_CHIN))


def bump(x, y, cx, cy, sx, sy):
    return math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2)


def mask_height(x, y):
    """Relief of Pom's porcelain face: x across, y up, result towards the viewer."""
    span = MASK_TOP if y >= 0 else MASK_CHIN
    jaw = 1 - 0.30 * min(1, max(0, -y / MASK_CHIN)) ** 1.6
    r2 = min(1, (x / (MASK_W * jaw)) ** 2 + (y / span) ** 2)
    z = 0.030 * (1 - r2) ** 0.55
    bridge = max(0, min(1, (0.016 - y) / 0.026))
    if y > -0.012:
        z += 0.0125 * bridge * math.exp(-((x / (0.0042 + 0.0025 * bridge)) ** 2))
    else:
        z += 0.0125 * math.exp(-((x / 0.0067) ** 2)) * math.exp(-(((y + 0.012) / 0.0035) ** 2))
    z += 0.0045 * bump(abs(x), y, 0.017, 0.021, 0.013, 0.006)
    z += 0.0050 * bump(abs(x), y, 0.022, -0.013, 0.010, 0.010)
    z -= 0.0030 * bump(abs(x), y, 0.0175, 0.006, 0.011, 0.007)
    z += 0.0040 * bump(x, y, 0, -0.030, 0.014, 0.008)
    z += 0.0050 * bump(x, y, 0, -0.050, 0.010, 0.008)
    return z


def eye_curve(s, side, upper):
    """Point on the almond eye opening. s runs from the inner (-1) to the outer (1) corner."""
    x = 0.0178 + s * 0.0122
    tilt = 0.0022 * s
    height = 0.0074 if upper else -0.0046
    lift = height * max(0, 1 - abs(s) ** 2.1) ** 0.75
    return side * x, 0.0055 + tilt + lift


def face_outwards(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(obj.data)
    bm.free()


def mask():
    rings, sides = 44, 96
    verts, faces = [(0, 0, mask_height(0, 0))], []
    for i in range(1, rings + 1):
        k = i / rings
        for j in range(sides):
            p = mask_outline(2 * math.pi * j / sides) * k
            verts.append((p.x, p.y, mask_height(p.x, p.y)))
    for j in range(sides):
        faces.append((0, 1 + j, 1 + (j + 1) % sides))
    for i in range(rings - 1):
        for j in range(sides):
            a, b = 1 + i * sides + j, 1 + i * sides + (j + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    face = Part("pom_mask").add(verts, faces, "cream", True).build()
    face_outwards(face)
    solid = face.modifiers.new("solid", "SOLIDIFY")
    solid.thickness = 0.003
    solid.offset = -1
    for side in (-1, 1):
        n = 28
        loop = [eye_curve(-1 + 2 * i / n, side, True) for i in range(n + 1)]
        loop += [eye_curve(1 - 2 * i / n, side, False) for i in range(1, n)]
        count = len(loop)
        cv = [(x, y, z) for z in (0.0, 0.08) for x, y in loop]
        cf = [tuple(range(count)), tuple(range(count, 2 * count))]
        cf += [(i, (i + 1) % count, count + (i + 1) % count, count + i) for i in range(count)]
        cutter = Part("cutter").add(cv, cf, "ink").build()
        face_outwards(cutter)
        cut = face.modifiers.new("eye", "BOOLEAN")
        cut.object, cut.operation, cut.solver = cutter, "DIFFERENCE", "EXACT"
    mesh = bpy.data.meshes.new_from_object(face.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    face.modifiers.clear()
    face.data = mesh
    for obj in [o for o in bpy.data.objects if o.name.startswith("cutter")]:
        bpy.data.objects.remove(obj)
    return face


def on_mask(x, y, lift=0.0007):
    return x, y, mask_height(x, y) + lift


def stroke(part, points, widths, mat, lift=0.0009):
    """A tapered brush stroke painted onto the mask."""
    verts, faces = [], []
    n = len(points)
    for i, (x, y) in enumerate(points):
        ax, ay = points[max(i - 1, 0)]
        bx, by = points[min(i + 1, n - 1)]
        length = math.hypot(bx - ax, by - ay) or 1
        nx, ny = -(by - ay) / length, (bx - ax) / length
        for k in (-1, 0, 1):
            w = widths[i] / 2 * k
            verts.append(on_mask(x + nx * w, y + ny * w, lift))
    for i in range(n - 1):
        for k in (0, 1):
            a = i * 3 + k
            faces.append((a, a + 3, a + 4, a + 1))
    part.add(verts, faces, mat, True)


def brow_points(side, raise_=0.0, angry=0.0):
    points = []
    for i in range(13):
        s = i / 12
        x = 0.0055 + 0.0265 * s
        y = 0.0185 + 0.0062 * math.sin(math.pi * min(1, s * 0.95 + 0.12)) + raise_ * (0.0075 + 0.003 * s)
        y += angry * (0.0055 * (s - 0.45))
        points.append((side * x, y))
    return points


BROW_WIDTH = [0.0042 * (0.45 + math.sin(math.pi * min(1, i / 12 * 0.75 + 0.22)) ** 1.2) * (1 - 0.6 * (i / 12) ** 3) for i in range(13)]


def mouth_part(name, open_=0.0, smile=1.0, smirk=0.0, round_=0.0):
    """Dark mouth, teeth and lips. The topology is the same for every expression."""
    part = Part(name)
    n = 24
    half = 0.0150 + 0.0040 * smile - 0.0070 * round_

    def edge(s, upper):
        corner = (0.0062 * smile * abs(s) ** 1.7) + 0.0045 * smirk * max(0, s) ** 1.5
        base = -0.0300 - 0.0020 * smile + corner
        body = max(0, 1 - abs(s) ** 2.3) ** 0.62
        gap = 0.0006 + 0.0100 * open_ + 0.0075 * round_
        if upper:
            return s * half, base + body * (0.0010 + 0.0045 * round_)
        return s * half, base - body * gap

    def sheet(top, bottom, mat, lift, rows=4):
        verts, faces = [], []
        for i in range(n + 1):
            (x0, y0), (x1, y1) = top(-1 + 2 * i / n), bottom(-1 + 2 * i / n)
            for r in range(rows + 1):
                t = r / rows
                verts.append(on_mask(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, lift))
        for i in range(n):
            for r in range(rows):
                a = i * (rows + 1) + r
                faces.append((a, a + 1, a + rows + 2, a + rows + 1))
        part.add(verts, faces, mat, True)

    def teeth_bottom(s):
        x0, y0 = edge(s, True)
        _, y1 = edge(s, False)
        return x0, y0 + (y1 - y0) * 0.45 * (1 - round_ * 0.5)

    sheet(lambda s: edge(s, True), lambda s: edge(s, False), "mouth", 0.0008)
    sheet(lambda s: edge(s * 0.93, True), lambda s: teeth_bottom(s * 0.93), "ceramic", 0.0014)
    ss = [-1.06 + 2.12 * i / n for i in range(n + 1)]
    taper = [0.0007 + 0.0016 * max(0, 1 - abs(s) ** 2) for s in ss]
    clamp = lambda s: max(-1, min(1, s))
    stroke(part, [(edge(clamp(s), True)[0] * abs(s) / max(1e-6, abs(clamp(s))), edge(clamp(s), True)[1]) for s in ss], taper, "ink", 0.0019)
    stroke(part, [edge(clamp(s), False) for s in ss], [w * 0.75 for w in taper], "ink", 0.0019)
    return part


def with_shapes(basis, variants):
    """Turn same-topology parts into shape keys on the first."""
    obj = basis.build()
    obj.shape_key_add(name="Basis")
    for name, part in variants.items():
        key = obj.shape_key_add(name=name)
        for i, v in enumerate(part.verts):
            key.data[i].co = v
        key.value = 0
    return obj


def eyes(side):
    """A shallow puppet eye behind the mask, with a painted iris and a sliding lid."""
    letter = "l" if side < 0 else "r"
    cx, cy = side * 0.0178, 0.0062
    radius, depth = 0.0200, 0.0035
    center = Vector((cx, cy, mask_height(cx, cy) - radius - depth + 0.0015))
    ball = Part(f"pom_eye_{letter}")
    ball.blob((0, 0, 0), (radius,) * 3, "ceramic", rings=20, sides=28)
    for size, mat, lift, off in ((0.0081, "ink", 0.0002, (0, 0)), (0.0070, "iris", 0.0004, (0, 0)), (0.0037, "ink", 0.0006, (0, 0)), (0.0017, "ceramic", 0.0009, (-0.0024, 0.0028))):
        verts, faces = [], []
        for r in range(4):
            for j in range(24):
                a = 2 * math.pi * j / 24
                x, y = off[0] + math.cos(a) * size * r / 3, off[1] + math.sin(a) * size * r / 3
                verts.append((x, y, math.sqrt(radius**2 - x * x - y * y) + lift))
        for r in range(3):
            for j in range(24):
                k = (j + 1) % 24
                faces.append((r * 24 + j, r * 24 + 24 + j, r * 24 + 24 + k, r * 24 + k))
        ball.add(verts, faces, mat, True)
    eye = ball.build()
    eye.location = center

    lid = Part(f"pom_lid_{letter}")
    verts, faces = [], []
    shell = radius + 0.0012
    for i in range(9):
        lat = math.radians(4 + 82 * i / 8)
        for j in range(21):
            lon = math.radians(-80 + 160 * j / 20)
            verts.append((shell * math.sin(lon) * math.cos(lat), shell * math.sin(lat), shell * math.cos(lon) * math.cos(lat)))
    for i in range(8):
        for j in range(20):
            a = i * 21 + j
            faces.append((a, a + 1, a + 22, a + 21))
    lid.add(verts, faces, "cream", True)
    lid.tube([Vector(v) * 1.01 for v in verts[:21]], 0.0008, "ink", sides=6)
    cover = lid.build()
    cover.location = center
    return eye, cover


def pom():
    """Pom's head with the face towards +Z and the forehead towards +Y. Returns the root empty."""
    root = bpy.data.objects.new("pom", None)
    bpy.context.scene.collection.objects.link(root)
    pieces = [mask()]

    paint = Part("pom_paint")
    for side in (-1, 1):
        n = 20
        upper = [eye_curve(-1.0 + 2.0 * i / n, side, True) for i in range(n + 1)]
        ox, oy = upper[-1]
        upper += [(ox + side * 0.0024 * k, oy + 0.0016 * k) for k in (0.5, 1, 1.5, 2)]
        width = [0.0009 + 0.0019 * (i / n) ** 1.3 for i in range(n + 1)] + [0.0022, 0.0016, 0.0009, 0.0002]
        stroke(paint, upper, width, "ink")
        stroke(paint, [eye_curve(-1 + 2 * i / n, side, False) for i in range(n + 1)], [0.0008] * (n + 1), "ink")
        stroke(paint, [(side * (0.0245 + 0.001 * k), -0.0050 - 0.0032 * k) for k in range(4)], [0.0015, 0.0013, 0.0008, 0.0002], "brow")
    stroke(paint, [(-0.0045, -0.0165), (-0.0025, -0.0178), (0, -0.0172), (0.0025, -0.0178), (0.0045, -0.0165)], [0.0003, 0.0009, 0.0006, 0.0009, 0.0003], "ink")
    crack = [(0.012, 0.0440), (0.0145, 0.0400), (0.0130, 0.0365), (0.0165, 0.0330), (0.0155, 0.0305)]
    stroke(paint, crack, [0.0008, 0.0007, 0.0006, 0.0005, 0.0002], "brass")
    pieces.append(paint.build())

    for side, letter in ((-1, "l"), (1, "r")):
        def brow(**kw):
            part = Part(f"pom_brow_{letter}")
            stroke(part, brow_points(side, **kw), BROW_WIDTH, "brow", 0.0014)
            return part
        pieces.append(with_shapes(brow(), {"raise": brow(raise_=1), "angry": brow(angry=1)}))

    pieces.append(with_shapes(
        mouth_part("pom_mouth"),
        {
            "grin": mouth_part("m", open_=0.75, smile=1.5),
            "smirk": mouth_part("m", open_=0.1, smile=0.9, smirk=1.2),
            "whoa": mouth_part("m", open_=0.35, smile=-0.6, round_=1),
        },
    ))
    for side in (-1, 1):
        pieces += eyes(side)

    hood = Part("pom_hood")
    rings, sides = 18, 72
    verts, faces = [], []
    for i in range(rings + 1):
        t = i / rings
        k, depth = math.cos(t * math.pi / 2) ** 0.6, -0.052 * math.sin(t * math.pi / 2)
        for j in range(sides):
            a = 2 * math.pi * j / sides
            p = mask_outline(a)
            seam = 1 + 0.035 * abs(math.sin(a * 4.5 + 0.4)) * math.sin(min(1, t * 1.4) * math.pi) - 0.02
            swell = 1.13 + 0.14 * math.sin(min(1, t * 1.7) * math.pi)
            verts.append((p.x * k * seam * swell, p.y * k * seam * swell, depth + 0.004))
    for i in range(rings):
        for j in range(sides):
            a, b = i * sides + j, i * sides + (j + 1) % sides
            faces.append((a, a + sides, b + sides, b))
    hood.add(verts, faces, "glove", True)
    rim = [(*(mask_outline(2 * math.pi * j / 64) * 1.07), 0.0025) for j in range(65)]
    hood.tube(rim, 0.0062, "glove_light", sides=10, caps=False)
    for side in (-1, 1):
        hood.at(side * 0.048, 0.002, -0.010, ry=side * math.pi / 2)
        for r, h, mat in ((0.0125, 0.006, "glove_light"), (0.0085, 0.0095, "brass"), (0.0035, 0.0115, "ink")):
            hood.tube([(0, 0, 0), (0, 0, h)], r, mat, sides=20, smooth=False)
    hood.at()
    pieces.append(hood.build())
    for piece in pieces:
        piece.parent = root
    return root


def build_right():
    chains = finger_chains(False)
    obj, chains = glove("glove_right", "glove", mirror=False)
    rig = armature("pim_right", chains, extra=[("pom_neck", (0, 0.03, 0.018), (0, 0.03, 0.05), "hand", (0, -1, 0))])
    skin_glove(obj, rig, chains)

    plates = Part("knuckles")
    for name in ("index", "middle", "ring", "pinky"):
        p = chains[name][0][0]
        plates.blob((p.x, p.y + 0.002, p.z + 0.0085), (0.0098, 0.0125, 0.0075), "glove_light", rings=8, sides=12)
    plates.tube([(0, 0.015, 0.012), (0, 0.03, 0.020), (0, 0.05, 0.022)], [0.024, 0.026, 0.020], "glove_light", sides=20)
    bind(plates.build(), rig, "hand")

    # The reel sits in the palm; the cable leaves through the brass throat in front.
    reel = Part("reel")
    reel.tube([(-0.026, 0.066, -0.034), (0.026, 0.066, -0.034)], 0.019, "steel", sides=24, smooth=False)
    for x in (-0.028, 0.026):
        reel.tube([(x, 0.066, -0.034), (x + 0.003, 0.066, -0.034)], 0.0225, "brass", sides=24, smooth=False)
    reel.tube([(0, 0.075, -0.034), (0, 0.118, -0.032), (0, 0.130, -0.031)], [0.012, 0.010, 0.013], "brass", sides=16, smooth=False)
    bind(reel.build(), rig, "hand")

    wrist = Part("wrist_right")
    cuff(wrist, -0.030, 0.0315, 0.046, "glove")
    cuff(wrist, -0.030, 0.0335, 0.014, "glove_light")
    wrist.at(-0.034, -0.030, 0.006, ry=-math.pi / 2)
    wrist.tube([(0, 0, 0), (0, 0, 0.008)], 0.013, "glove_light", sides=20, smooth=False)
    wrist.tube([(0, 0, 0.007), (0, 0, 0.011)], 0.008, "brass", sides=20, smooth=False)
    wrist.at()
    bind(wrist.build(), rig, "forearm")
    dress(rig, "right", 2)

    head = pom()
    mount = Matrix.Translation((0, 0.036, 0.062)) @ Matrix.Rotation(math.radians(38), 4, "X")
    head.parent = rig
    head.parent_type = "BONE"
    head.parent_bone = "pom_neck"
    bpy.context.view_layer.update()
    head.matrix_world = mount
    return rig


def build_left():
    obj, chains = glove("glove_left", "glove", mirror=True)
    rig = armature("pim_left", chains)
    skin_glove(obj, rig, chains)
    wrist = Part("wrist_left")
    cuff(wrist, -0.026, 0.0315, 0.038, "glove")
    cuff(wrist, -0.026, 0.0335, 0.010, "brass", 0.0025)
    bind(wrist.build(), rig, "forearm")
    for name, seg, t in (("index", 0, 0.62), ("ring", 0, 0.6)):
        points, radius = chains[name]
        c = points[seg].lerp(points[seg + 1], t)
        d = (points[seg + 1] - points[seg]).normalized()
        one = Part(f"ring_{name}")
        one.tube([c - d * 0.002, c + d * 0.002], radius * 1.02, "brass", sides=20)
        bind(one.build(), rig, f"{name}_1")
    dress(rig, "left", 7)
    return rig


THIGH, SHIN = 0.44, 0.44


def build_leg():
    """The right leg, hip at -Y and ankle at the origin, with the knee cap facing +Z. The game mirrors it."""
    data = bpy.data.armatures.new("pim_leg")
    rig = bpy.data.objects.new("pim_leg", data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for label, head, tail, parent in (("thigh", -THIGH - SHIN, -SHIN, None), ("shin", -SHIN, 0, "thigh"), ("foot", 0, 0.09, "shin")):
        b = data.edit_bones.new(label)
        b.head, b.tail = (0, head, 0), (0, tail, 0)
        b.align_roll(Vector((0, 0, 1)))
        b.parent = data.edit_bones[parent] if parent else None
    bpy.ops.object.mode_set(mode="OBJECT")
    limb("trousers", rig, -SHIN, ("thigh", "shin"), [(-0.90, 0.105, "indigo"), (-0.70, 0.094, "indigo"), (-SHIN, 0.072, "indigo"), (-0.27, 0.070, "indigo"), (-0.10, 0.056, "indigo"), (-0.07, 0.048, "cream"), (-0.055, 0.046, "cream")], 12, folds=0.08, steps=90)
    shoe = Part("shoe")
    # The sole lies at y = 0.085 and the toe points towards +Z.
    shoe.tube([(0, -0.07, -0.005), (0, -0.01, 0.0), (0, 0.035, 0.01)], [0.043, 0.045, 0.05], "glove", 18)
    shoe.blob((0, 0.040, 0.045), (0.048, 0.044, 0.105), "glove", rings=14, sides=18)
    shoe.blob((0, 0.046, 0.125), (0.047, 0.032, 0.055), "cream", rings=12, sides=18)
    shoe.blob((0, 0.066, 0.055), (0.054, 0.020, 0.135), "coral", rings=12, sides=20)
    for i in range(4):
        shoe.beam((-0.03, -0.004 + i * 0.002, 0.045 + i * 0.022), (0.03, -0.004 + i * 0.002, 0.045 + i * 0.022), 0.008, "cream")
    bind(shoe.build(), rig, "foot")
    return rig


def build_torso():
    """Pim from the collarbones (y = 0) down to the hips, as seen when looking down. The chest faces +Z."""
    part = Part("torso")
    rings = [(0.035, 0.002, 0.002, "cream"), (0.03, 0.045, 0.045, "cream"), (0.0, 0.062, 0.058, "cream"), (-0.02, 0.10, 0.075, "indigo"), (-0.08, 0.165, 0.10, "jacket"), (-0.20, 0.175, 0.118, "jacket"), (-0.33, 0.160, 0.112, "jacket"), (-0.345, 0.150, 0.100, "cream"),
             (-0.36, 0.142, 0.095, "indigo"), (-0.45, 0.138, 0.093, "indigo"), (-0.52, 0.150, 0.10, "glove"), (-0.555, 0.152, 0.102, "glove"), (-0.66, 0.16, 0.11, "indigo")]
    sides = 40
    for (y0, w0, d0, _), (y1, w1, d1, mat) in zip(rings, rings[1:]):
        verts = []
        for y, w, d in ((y0, w0, d0), (y1, w1, d1)):
            for j in range(sides):
                a = 2 * math.pi * j / sides
                fold = 1 + 0.05 * noise.noise(Vector((math.cos(a) * 1.4, y * 9, math.sin(a) * 1.4)))
                verts.append((math.cos(a) * w * fold, y, math.sin(a) * d * fold))
        part.add(verts, [(j, (j + 1) % sides, sides + (j + 1) % sides, sides + j) for j in range(sides)], mat, True)
    # The harlequin panel and a crooked zip.
    panel = [(0.02 + 0.13 * u, -0.09 - 0.22 * v, 0.0) for v in (0, 0.25, 0.5, 0.75, 1) for u in (0, 0.33, 0.66, 1)]
    verts = [(x, y, 0.122 * math.sqrt(max(0, 1 - (x / 0.18) ** 2)) + 0.004) for x, y, _ in panel]
    part.add(verts, [(r * 4 + c, r * 4 + c + 1, r * 4 + c + 5, r * 4 + c + 4) for r in range(4) for c in range(3)], "harlequin", True, [(x * 14, y * 9) for x, y, _ in panel])
    part.tube([(0.015, -0.07, 0.108), (0.0, -0.18, 0.126), (-0.02, -0.34, 0.118)], 0.005, "ceramic", 6)
    part.box((0, -0.538, 0.103), (0.05, 0.03, 0.012), "brass")
    return part.build()
