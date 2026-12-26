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
    "index": ((-0.029, 0.092, 0.003), (0.042, 0.025, 0.019), 0.0105, 0.11),
    "middle": ((-0.008, 0.096, 0.004), (0.045, 0.028, 0.020), 0.0108, 0.025),
    "ring": ((0.012, 0.092, 0.002), (0.042, 0.026, 0.019), 0.0101, -0.045),
    "pinky": ((0.030, 0.083, -0.002), (0.034, 0.020, 0.016), 0.009, -0.16),
}
# Shoulder to elbow and elbow to wrist. Together they are Pim's whole reach.
UPPER, FOREARM = 0.29, 0.25
THUMB = ((-0.022, 0.023, -0.009), (0.043, 0.032, 0.024), 0.014)


def finger_chains(mirror):
    chains = {}
    for name, (base, lengths, radius, splay) in FINGERS.items():
        direction = Vector((-math.sin(splay), math.cos(splay), -0.025)).normalized()
        points = [Vector(base)]
        for length in lengths:
            points.append(points[-1] + direction * length)
            direction = (direction + Vector((0, 0, -0.045))).normalized()
        chains[name] = (points, radius)
    points = [Vector(THUMB[0])]
    direction = Vector((-0.74, 0.65, -0.16)).normalized()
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
    """A single leather skin over the palm, the ball of the thumb and the fingers."""
    m = -1 if mirror else 1
    part = Part(name)
    chains = finger_chains(mirror)
    # Distance from wrist, half width, thickness above and below the bones.
    palm = [
        (-0.045, 0.029, 0.024, 0.024), (-0.012, 0.029, 0.022, 0.022), (0.012, 0.029, 0.017, 0.019),
        (0.048, 0.037, 0.014, 0.017), (0.072, 0.041, 0.014, 0.015), (0.091, 0.039, 0.013, 0.012), (0.106, 0.032, 0.009, 0.007),
    ]
    rows = []
    for i in range(40):
        y = palm[0][0] + (palm[-1][0] - palm[0][0]) * i / 39
        row = []
        section = sample(palm, y)
        for j in range(48):
            x, z = oval(-2 * math.pi * j / 48, *section, 2.8)
            # The little finger sits further back, on the folded edge of the palm.
            edge = smoothstep(m * x, 0.001, 0.038) * smoothstep(y, 0.04, 0.1)
            row.append((x, y - 0.013 * edge, z - 0.005 * edge))
        rows.append(row)
    loft(part, rows, mat)
    part.blob((-0.022 * m, 0.041, -0.011), (0.021, 0.036, 0.014), mat, rings=16, sides=24)
    for finger, (points, radius) in chains.items():
        dense, radii = [], []
        for i, (a, b) in enumerate(zip(points, points[1:])):
            for k in range(8):
                t = k / 8
                dense.append(a.lerp(b, t))
                # Narrow between joints, with a soft pad under the fingertip.
                size = 1 - 0.12 * (i + t) - 0.075 * math.sin(math.pi * t)
                if i == 2:
                    size += 0.075 * math.sin(math.pi * t)
                if finger == "thumb" and i == 0:
                    size += 0.28 * (1 - t)
                radii.append(radius * size)
        dense.append(points[-1])
        radii.append(radius * 0.64)
        part.tube(dense, radii, mat, sides=16)
        part.blob(points[-1], (radius * 0.64,) * 3, mat)
    obj = part.build()
    face_outwards(obj)
    fuse(obj, 0.00145, 5, 0.25)
    mesh = obj.data
    # The leather stretches over the knuckle ridge and falls away between tendons.
    normals = [v.normal.copy() for v in mesh.vertices]
    for v, normal in zip(mesh.vertices, normals):
        x, y, z = v.co
        dorsal = smoothstep(z, 0, 0.011)
        for (cx, cy, _), _, _, _ in FINGERS.values():
            ridge = bump(m * x, y, cx, cy, 0.009, 0.014)
            tendon = bump(m * x, y, cx * (0.45 + 6 * y), 0.062, 0.004, 0.031)
            v.co.z += dorsal * (0.0026 * ridge + 0.0015 * tendon)
        v.co += normal * 0.0011 * wrinkle(v.co, 96, 180, 4) * (1 - smoothstep(y, 0.115, 0.14))
    mesh.materials.clear()
    for name in (mat, "skin"):
        mesh.materials.append(material(name))
    for polygon in mesh.polygons:
        _, t, i, finger = min((*segment_distance(polygon.center, points[i], points[i + 1]), i, name) for name, (points, _) in chains.items() for i in range(3))
        # The glove is cut off above the middle knuckle.
        polygon.material_index = 1 if (i, t) > glove_end(finger) else 0
    return obj, chains


# Where the glove ends on each finger: the segment, and how far along it.
def glove_end(finger):
    return (1, 0.24 if finger == "thumb" else 0.34)


def finish_glove(rig, chains, glove):
    """Felled seams down the sides of the hand, rolled finger hems and nails."""
    seam = Part("seams")
    for side in (-1, 1):
        path = []
        for i in range(29):
            t = i / 28
            y = 0.002 + 0.074 * t
            x = side * (0.020 + 0.014 * math.sin(t * 1.8))
            hit, at, normal, _ = glove.ray_cast((x, y, 0.05), (0, 0, -1))
            if hit:
                path.append(at + normal * 0.0001)
        seam.tube(path, 0.00075, "glove_light", sides=6)
    skin_glove(seam.build(), rig, chains)

    for finger, (points, radius) in chains.items():
        i, t = glove_end(finger)
        a, b = points[i], points[i + 1]
        along = (b - a).normalized()
        end = a.lerp(b, t)
        size = radius * (1 - 0.12 * (i + t))
        hem = Part(f"hem_{finger}")
        hem.tube([end - along * 0.003, end - along * 0.0015, end + along * 0.001, end + along * 0.0025], [size * 0.94, size + 0.0005, size + 0.0005, size * 0.87], "glove_light", sides=20)
        skin_glove(hem.build(), rig, chains)
        a, b = points[2], points[3]
        along = (b - a).normalized()
        up = (Vector((0, 0, 1)) if finger != "thumb" else Vector((-0.35 if b.x < 0 else 0.35, -0.2, 0.9))).normalized()
        up = (up - along * up.dot(along)).normalized()
        across = along.cross(up)
        size = radius * 0.69
        verts = []
        for u in range(7):
            for k in range(7):
                x, y = k / 3 - 1, u / 6
                round_ = 1 - 0.4 * (2 * y - 1) ** 4
                angle = x * 0.84 * round_
                verts.append(a.lerp(b, 0.54) + along * (y * radius * 1.15) + (across * math.sin(angle) + up * math.cos(angle)) * (size * (1.10 - 0.16 * y)))
        nail = Part(f"nail_{finger}")
        nail.add(verts, [(u * 7 + k, u * 7 + k + 1, u * 7 + k + 8, u * 7 + k + 7) for u in range(6) for k in range(6)], "nail", True)
        bind(nail.build(), rig, f"{finger}_3")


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
    bone("elbow", (0, -FOREARM, 0), (0, -FOREARM + 0.05, 0), "upper")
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
        reach = 0.018 if name == "thumb" else 0.013
        into = max(0.0, min(1.0, (knuckle + reach) / (2 * reach)))
        into = smoothstep(into, 0, 1) * (1 - smoothstep(best[0], 0.001, 0.013))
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


def limb(name, rig, joint, sections, seed, folds=0.07, sides=40, steps=72, flat=0.95):
    """Cloth or skin around an arm that lies along Y and bends at `joint`.

    `sections` lists (y, radius, material) from the shoulder to the wrist. Folds gather at the joint and at the pushed-up hem, and `flat` is how thick the arm is for its width.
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
        gather = 1 + 1.2 * math.exp(-(((y - joint) / 0.05) ** 2)) + math.exp(-(((y - end) / 0.035) ** 2))
        for j in range(sides + 1):
            a = 2 * math.pi * j / sides
            p = Vector((math.cos(a), math.sin(a), 0))
            # Broad flat planes with sharp creases between them, like folded card.
            crease = abs(noise.noise(Vector((p.x * 0.9 + seed, y * 15 + p.y * 1.2, p.y * 0.9))))
            wide = noise.noise(Vector((p.x * 0.7 + seed * 3, y * 7 + p.x * 0.8, p.y * 0.7)))
            r = at(y) * (1 + folds * gather * (crease * 1.7 - 0.45) + folds * 0.8 * wide)
            if name.startswith("skin_"):
                # Two long planes run into the tendons at the wrist.
                r += 0.0014 * math.cos(3 * a + y * 9) + 0.0006 * math.cos(7 * a - y * 13)
                r += 0.00028 * noise.noise(Vector((p.x * 6, p.y * 6, y * 160)))
            # The hem never sits quite level.
            slack = folds * 0.09 * smoothstep(y, end - 0.05, end) * noise.noise(Vector((p.x * 1.1 + seed * 7, p.y * 1.1, 0)))
            verts.append((p.x * r, y + slack, p.y * r * (flat + (0.97 - flat) * smoothstep(-y, 0.02, 0.2))))
            uvs.append((j / sides, y))
    ring = sides + 1
    for i in range(steps):
        y = start + (end - start) * (i + 0.5) / steps
        mat = next(m for (y0, _, _), (y1, _, m) in zip(sections, sections[1:]) if y <= y1)
        # Cloth is measured in meters, and the harlequin in diamonds.
        scale = (6, 8.5) if mat == "harlequin" else (0.36, 1)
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
    skin_to(obj, rig, lambda p: dict(zip(("upper", "elbow", "forearm"), tent((p.y - joint) / 0.07))))
    return obj


def dress(rig, side, seed):
    """A cropped jacket with its sleeve pushed up over an indigo lining, and a bare forearm. The right sleeve carries the harlequin."""
    elbow = -FOREARM
    panel, seam = ("harlequin", "harlequin") if side == "right" else ("jacket", "cream")
    limb(f"skin_{side}", rig, elbow, [(-0.19, 0.039, "skin"), (-0.145, 0.0395, "skin"), (-0.055, 0.0268, "skin"), (-0.02, 0.0262, "skin")], seed, folds=0.008, steps=64, flat=0.8)
    limb(f"lining_{side}", rig, elbow, [(-0.21, 0.041, "indigo"), (-0.150, 0.0465, "indigo"), (-0.132, 0.0455, "indigo"), (-0.131, 0.041, "indigo")], seed + 5, folds=0.08, steps=30)
    limb(
        f"sleeve_{side}", rig, elbow,
        [(-0.600, 0.002, "jacket"), (-0.595, 0.026, "jacket"), (-0.582, 0.043, "jacket"), (-0.555, 0.056, panel), (-0.500, 0.060, panel), (-0.400, 0.055, panel), (-0.315, 0.052, panel), (-0.309, 0.055 if seam == "cream" else 0.052, seam),
         (-0.250, 0.052, panel), (-0.200, 0.053, panel), (-0.196, 0.056, "cream"), (-0.166, 0.055, "jacket"), (-0.161, 0.045, "jacket")],
        seed, folds=0.075, steps=130,
    )


def cuff(part, y, radius, width, mat, thickness=0.004):
    """A worn leather strap around the wrist: rounded at the edges, a little wider towards the arm, and never quite round."""
    profile = [(-1, -2.6), (-1, 0), (-0.94, 0.6), (-0.8, 1), (-0.3, 0.8), (0.3, 0.75), (0.8, 1), (0.94, 0.6), (1, 0), (1, -2.6)]
    sides = 40
    verts, faces = [], []
    for px, pr in profile:
        for j in range(sides):
            a = 2 * math.pi * j / sides
            at = y + px * width / 2
            worn = 0.0016 * noise.noise(Vector((math.cos(a) * 1.6, math.sin(a) * 1.6, at * 40)))
            r = radius - (at + 0.03) * 0.05 + pr * thickness + worn
            verts.append((math.cos(a) * r, at + worn, math.sin(a) * r * 0.9))
    for i in range(len(profile) - 1):
        for j in range(sides):
            k = (j + 1) % sides
            faces.append((i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j))
    part.add(verts, faces, mat, True)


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


def palm_reel(rig):
    """The cable leaves the reel through the brass throat in front of the palm."""
    reel = Part("reel")
    reel.tube([(-0.026, 0.066, -0.034), (0.026, 0.066, -0.034)], 0.019, "steel", sides=24, smooth=False)
    for x in (-0.028, 0.026):
        reel.tube([(x, 0.066, -0.034), (x + 0.003, 0.066, -0.034)], 0.0225, "brass", sides=24, smooth=False)
    reel.tube([(0, 0.075, -0.034), (0, 0.118, -0.032), (0, 0.130, -0.031)], [0.012, 0.010, 0.013], "brass", sides=16, smooth=False)
    bind(reel.build(), rig, "hand")


def build_right():
    obj, chains = glove("glove_right", "glove", mirror=False)
    rig = armature("pim_right", chains, extra=[("pom_neck", (0, 0.03, 0.018), (0, 0.03, 0.05), "hand", (0, -1, 0))])
    skin_glove(obj, rig, chains)

    palm_reel(rig)

    wrist = Part("wrist_right")
    cuff(wrist, -0.030, 0.0315, 0.046, "glove")
    cuff(wrist, -0.030, 0.0335, 0.014, "glove_light")
    wrist.at(-0.034, -0.030, 0.006, ry=-math.pi / 2)
    wrist.tube([(0, 0, 0), (0, 0, 0.008)], 0.013, "glove_light", sides=20, smooth=False)
    wrist.tube([(0, 0, 0.007), (0, 0, 0.011)], 0.008, "brass", sides=20, smooth=False)
    wrist.at()
    bind(wrist.build(), rig, "forearm")
    finish_glove(rig, chains, obj)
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
        one.tube([c - d * 0.002, c + d * 0.002], radius * 0.925, "brass", sides=20)
        bind(one.build(), rig, f"{name}_1")
    finish_glove(rig, chains, obj)
    dress(rig, "left", 7)
    return rig


# ---------------------------------------------------------------- the body

# Pim stands on z = 0 and faces +Y, with the right side at +X. `game/body/legs.ts` poses the same joints.
ANKLE, KNEE, HIP, HIP_X, KNEE_X = 0.08, 0.48, 0.90, 0.085, 0.078
WAIST, SHOULDER = 1.05, 1.385
HEM, WAISTBAND = 0.158, 1.0

# Height, half width, depth in front and behind.
TRUNK = [
    (0.800, 0.095, 0.045, 0.070), (0.840, 0.140, 0.072, 0.100), (0.885, 0.162, 0.086, 0.114), (0.935, 0.157, 0.088, 0.108), (0.985, 0.140, 0.083, 0.088),
    (1.050, 0.119, 0.077, 0.072), (1.110, 0.123, 0.081, 0.076), (1.190, 0.135, 0.092, 0.086), (1.255, 0.141, 0.100, 0.090), (1.320, 0.146, 0.088, 0.090),
    (1.375, 0.140, 0.070, 0.082), (1.410, 0.104, 0.060, 0.072), (1.440, 0.063, 0.054, 0.062), (1.475, 0.054, 0.050, 0.054), (1.500, 0.053, 0.050, 0.052),
]
# Height, center across, half width, depth in front and behind.
LEG = [
    (0.100, 0.080, 0.040, 0.040, 0.041), (0.150, 0.080, 0.041, 0.040, 0.043), (0.200, 0.080, 0.041, 0.038, 0.047), (0.270, 0.080, 0.047, 0.041, 0.059),
    (0.335, 0.080, 0.052, 0.045, 0.065), (0.400, 0.079, 0.050, 0.048, 0.057), (0.445, 0.078, 0.050, 0.055, 0.050), (0.485, 0.078, 0.053, 0.060, 0.049),
    (0.530, 0.079, 0.056, 0.058, 0.055), (0.600, 0.081, 0.063, 0.066, 0.063), (0.690, 0.085, 0.073, 0.076, 0.073), (0.780, 0.087, 0.079, 0.081, 0.084), (0.840, 0.084, 0.077, 0.081, 0.094), (0.890, 0.074, 0.074, 0.076, 0.088), (0.940, 0.060, 0.060, 0.050, 0.060),
]


def smoothstep(x, a, b):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def sample(table, z):
    """A smooth curve through the rows of a table, by its first column."""
    i = max(0, min(len(table) - 2, next((i for i in range(len(table) - 1) if z <= table[i + 1][0]), len(table) - 2)))
    a, b = table[i], table[i + 1]
    before, after = table[max(0, i - 1)], table[min(len(table) - 1, i + 2)]
    span = b[0] - a[0]
    t = max(0.0, min(1.0, (z - a[0]) / span))
    out = []
    for p, q, r, s in zip(before[1:], a[1:], b[1:], after[1:]):
        into = (r - p) / max(1e-6, b[0] - before[0]) * span
        away = (s - q) / max(1e-6, after[0] - a[0]) * span
        out.append((2 * t**3 - 3 * t**2 + 1) * q + (t**3 - 2 * t**2 + t) * into + (3 * t**2 - 2 * t**3) * r + (t**3 - t**2) * away)
    return out


def oval(angle, width, front, back, square=2.25):
    """A rounded cross-section, deeper on one side than the other. Zero degrees is the right side, and ninety the front."""
    c, s = math.cos(angle), math.sin(angle)
    k = (abs(c) ** square + abs(s) ** square) ** (-1 / square)
    return c * k * width, s * k * (front if s > 0 else back)


def loft(part, rows, mat, sides=48, caps=True):
    """Joins rows of points, each a closed ring, into one skin."""
    verts = [p for row in rows for p in row]
    faces = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(len(rows) - 1) for j in range(sides)]
    if caps:
        faces += [tuple(range(sides))[::-1], tuple(range((len(rows) - 1) * sides, len(rows) * sides))]
    part.add(verts, faces, mat, True)


def ring(z, width, front, back, x=0.0, sides=48, square=2.25):
    return [(x + px, py, z) for px, py in (oval(2 * math.pi * j / sides, width, front, back, square) for j in range(sides))]


def fuse(obj, voxel, iterations, ratio):
    for kind, values in (("REMESH", {"mode": "VOXEL", "voxel_size": voxel}), ("SMOOTH", {"iterations": iterations}), ("DECIMATE", {"ratio": ratio})):
        modifier = obj.modifiers.new(kind, kind)
        for key, value in values.items():
            setattr(modifier, key, value)
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data = mesh
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))


def wrinkle(p, across, along, seed):
    """Folds in cloth: broad planes that meet in soft creases. Zero on average."""
    n = noise.noise(Vector((p.x * across + seed, p.y * across, p.z * along)))
    return 0.24 - abs(n) * 1.5


def cloth_folds(p):
    """How far the cloth of the top and trousers stands out at a point, in meters."""
    side = 1 if p.x > 0 else -1
    lean = Vector((p.x, p.y, p.z + 0.35 * p.y + 0.12 * side * p.x))
    behind = smoothstep(-p.y, -0.01, 0.04)
    knee = math.exp(-(((p.z - KNEE) / 0.05) ** 2))
    ankle = math.exp(-(((p.z - 0.19) / 0.045) ** 2))
    groin = math.exp(-(((p.z - 0.845 - 0.25 * (abs(p.x) - 0.08)) / 0.045) ** 2)) * smoothstep(p.y, 0.0, 0.05)
    seat = math.exp(-(((p.z - 0.79) / 0.03) ** 2)) * behind
    waist = math.exp(-(((p.z - 1.07) / 0.05) ** 2))
    folds = wrinkle(lean, 9, 34, 3) * (0.0085 * knee * (0.45 + 0.55 * behind) + 0.0075 * ankle + 0.0028 * groin + 0.0022 * seat + 0.009 * waist)
    return folds + 0.0022 * noise.noise(p * 11) + 0.0016 * wrinkle(lean, 7, 12, 8)


def tent(x):
    """Shares a point at x, from -1 to 1 across a joint, between the bone behind it, the half-bent joint, and the bone ahead."""
    x = max(-1.0, min(1.0, x))
    k = smoothstep(abs(x), 0, 1)
    return (k if x < 0 else 0, 1 - k, k if x > 0 else 0)


def body_weights(p):
    """Which bones move a point of the clothes or the skin under them."""
    side = "r" if p.x > 0 else "l"
    if p.z > 0.94:
        hips, waist, chest = tent((p.z - WAIST) / 0.09)
        return {"hips": hips, "waist": waist, "chest": chest}
    if p.z > KNEE + 0.09:
        # The crease runs from the hip bone down to the crotch, and the seat stretches further than the front.
        crease = p.z - 0.862 - 0.45 * (abs(p.x) - HIP_X)
        thigh, groin, hips = tent((crease + 0.012) / (0.052 + 0.03 * smoothstep(-p.y, 0, 0.08)))
        own = smoothstep(abs(p.x), 0.0, 0.028) if p.z > 0.78 else 1
        return {f"thigh_{side}": thigh * own, f"groin_{side}": groin * own, "hips": hips + (1 - own) * (thigh + groin)}
    if p.z > 0.2:
        shin, knee, thigh = tent((p.z - KNEE) / 0.075)
        return {f"shin_{side}": shin, f"knee_{side}": knee, f"thigh_{side}": thigh}
    foot = smoothstep(-p.z, -0.115, -0.075)
    return {f"shin_{side}": 1 - foot, f"foot_{side}": foot}


def skin_to(obj, rig, weights):
    """`weights` gives the share of each bone at a point."""
    groups = {}
    for v in obj.data.vertices:
        shares = {bone: w for bone, w in weights(v.co).items() if w > 0.002}
        total = sum(shares.values())
        for bone, w in shares.items():
            group = groups.get(bone) or groups.setdefault(bone, obj.vertex_groups.new(name=bone))
            group.add([v.index], w / total, "REPLACE")
    parent_to_rig(obj, rig)


def wrap_uvs(obj):
    """Wraps cloth around the trunk and each leg. One unit is one meter."""
    layer = obj.data.uv_layers.active or obj.data.uv_layers.new(name="UVMap")
    for polygon in obj.data.polygons:
        c = polygon.center
        leg = c.z < 0.85
        x, radius = ((HIP_X if c.x > 0 else -HIP_X), 0.066) if leg else (0, 0.125)
        middle = math.atan2(c.y, c.x - x)
        for loop in polygon.loop_indices:
            p = obj.data.vertices[obj.data.loops[loop].vertex_index].co
            turn = math.atan2(p.y, p.x - x) - middle
            layer.data[loop].uv = ((middle + math.atan2(math.sin(turn), math.cos(turn))) * radius, p.z)


def clothes(rig):
    """The top and trousers, one surface from the collar to the hems."""
    part = Part("clothes")
    heights = [0.80 + 0.70 * i / 70 for i in range(71)]
    loft(part, [ring(z, *sample(TRUNK, z)) for z in heights], "trousers")
    for side in (-1, 1):
        rows = []
        for i in range(85):
            z = 0.10 + 0.84 * i / 84
            x, width, front, back = sample(LEG, z)
            rows.append(ring(z, width, front, back, side * x))
        loft(part, rows, "trousers")
        part.blob((side * 0.074, -0.052, 0.868), (0.074, 0.070, 0.080), "trousers", rings=16, sides=24)
        part.blob((side * 0.062, 0.052, 1.262), (0.060, 0.058, 0.060), "trousers", rings=16, sides=24)
        part.blob((side * KNEE_X, 0.030, KNEE + 0.008), (0.036, 0.034, 0.044), "trousers", rings=12, sides=20)
    obj = part.build()
    fuse(obj, 0.0055, 9, 1.0)
    mesh = obj.data
    normals = [v.normal.copy() for v in mesh.vertices]
    for v, n in zip(mesh.vertices, normals):
        v.co += n * cloth_folds(v.co)
    reduce = obj.modifiers.new("reduce", "DECIMATE")
    reduce.ratio = 0.2
    mesh = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()
    obj.data = mesh

    # Straight cuts at the hems and the waistband.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    for z in (HEM, WAISTBAND):
        bmesh.ops.bisect_plane(bm, geom=[*bm.verts, *bm.edges, *bm.faces], plane_co=(0, 0, z), plane_no=(0, 0, 1), clear_inner=z == HEM)
    hems = {side: [v.co.copy() for v in bm.verts if v.is_boundary and v.co.x * side > 0] for side in (-1, 1)}
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.clear()
    for name in ("trousers", "indigo"):
        mesh.materials.append(material(name))
    for polygon in mesh.polygons:
        polygon.material_index = 1 if polygon.center.z > WAISTBAND else 0
        polygon.use_smooth = True
    wrap_uvs(obj)
    skin_to(obj, rig, body_weights)

    # A turned hem on each leg.
    part = Part("hems")
    for side, edge in hems.items():
        x = side * sample(LEG, HEM)[0]
        edge.sort(key=lambda p: math.atan2(p.y, p.x - x))
        part.tube([*edge, edge[0]], 0.0028, "trousers", 6, caps=False)
    skin_to(part.build(), rig, body_weights)


def belt(rig):
    part = Part("belt")
    sides = 64
    band = [(-0.020, 0.002), (-0.019, 0.007), (0.013, 0.007), (0.014, 0.001)]
    rows = []
    for dz, out in band:
        width, front, back = sample(TRUNK, WAISTBAND + dz)
        rows.append(ring(WAISTBAND + dz, width + out, front + out + 0.001, back + out, sides=sides))
    loft(part, rows, "glove", sides, caps=False)
    front = sample(TRUNK, WAISTBAND)[1]
    part.box((0, front + 0.010, WAISTBAND - 0.003), (0.046, 0.007, 0.030), "brass")
    part.box((0, front + 0.0125, WAISTBAND - 0.003), (0.030, 0.006, 0.016), "glove")
    for side in (-1, 1):
        for dx in (0.062, 0.112):
            width, depth, _ = sample(TRUNK, WAISTBAND)
            y = depth * max(0.0, 1 - (dx / width) ** 2.25) ** (1 / 2.25)
            part.at(side * dx, y + 0.008, WAISTBAND - 0.003, rz=-side * dx * 5)
            part.box((0, 0, 0), (0.011, 0.006, 0.042), "trousers")
        part.at()
    obj = part.build()
    skin_to(obj, rig, body_weights)


def jacket(rig):
    """Cropped and worn open, with a standing collar. The sleeves belong to the arms."""
    shell = [
        (1.110, 0.146, 0.116, 0.104), (1.150, 0.152, 0.121, 0.106), (1.210, 0.156, 0.130, 0.107), (1.265, 0.159, 0.133, 0.107), (1.325, 0.162, 0.112, 0.105),
        (1.375, 0.158, 0.086, 0.096), (1.408, 0.122, 0.071, 0.084), (1.430, 0.088, 0.064, 0.074), (1.450, 0.078, 0.064, 0.070), (1.490, 0.084, 0.074, 0.074),
    ]
    columns, rows = 72, 40

    def gap(z):
        """Half the opening at the front, as an angle. It is widest at the collar and the hem."""
        return 0.24 + 0.55 * smoothstep(z, 1.30, 1.47) + 0.16 * smoothstep(-z, -1.22, -1.11)

    def point(i, j):
        z = shell[0][0] + (shell[-1][0] - shell[0][0]) * i / rows
        width, front, back = sample(shell, z)
        t = j / columns
        turn = math.pi / 2 + gap(z) + (2 * math.pi - 2 * gap(z)) * t
        x, y = oval(turn, width, front, back)
        edge = min(t, 1 - t) * columns
        p = Vector((x, y, z))
        out = Vector((x, y * 1.4, 0)).normalized()
        hem = 1 - smoothstep(z, 1.11, 1.20)
        folds = 0.0085 * wrinkle(Vector((x, y, z + 0.5 * abs(x))), 8, 15, 21) * smoothstep(edge, 0, 8) + 0.006 * hem * math.sin(turn * 7 + 14 * z)
        # The front edges stand away from the chest and roll back at the collar.
        lapel = (1 - smoothstep(edge, 0, 9)) * (0.007 + 0.014 * smoothstep(z, 1.36, 1.46))
        p += out * (folds + lapel)
        p.z += hem * (0.007 * math.sin(3 * turn + 0.3) - 0.014 * smoothstep(y, 0.0, 0.1))
        return p

    grid = [[point(i, j) for j in range(columns + 1)] for i in range(rows + 1)]
    part = Part("jacket")
    verts = [p for row in grid for p in row]
    faces = [(i * (columns + 1) + j, i * (columns + 1) + j + 1, (i + 1) * (columns + 1) + j + 1, (i + 1) * (columns + 1) + j) for i in range(rows) for j in range(columns)]
    part.add(verts, faces, "jacket", True, [((j / columns) * 0.86, verts[i * (columns + 1) + j].z) for i in range(rows + 1) for j in range(columns + 1)])
    obj = part.build()
    face_outwards(obj)
    solid = obj.modifiers.new("solid", "SOLIDIFY")
    solid.thickness, solid.offset = 0.0045, 1
    obj.data = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    obj.modifiers.clear()

    trim = Part("trim")
    outer = lambda i, j, lift: grid[i][j] + Vector((grid[i][j].x, grid[i][j].y * 1.4, 0)).normalized() * lift
    # A zip along each edge, and a pale seam above the hem like the one in the paintings.
    for j in (0, columns):
        trim.tube([outer(i, j, 0.0025) for i in range(0, rows + 1)], 0.0034, "brass", 8)
    trim.tube([outer(3, j, 0.0050) for j in range(1, columns)], 0.0016, "cream", 6)
    trim.tube([outer(0, j, 0.0022) for j in range(0, columns + 1)], 0.0036, "jacket", 8)
    trim.tube([outer(rows, j, 0.0022) for j in range(0, columns + 1)], 0.0036, "jacket", 8)
    pull = outer(round(rows * 0.18), columns, 0.007)
    trim.box((pull.x, pull.y, pull.z - 0.012), (0.007, 0.004, 0.026), "ceramic")
    for each in (obj, trim.build()):
        skin_to(each, rig, lambda p: {"chest": smoothstep(p.z, 1.04, 1.22), "waist": 1 - smoothstep(p.z, 1.04, 1.22)})


# Along the foot: half width, height of the upper, and height of the ground under the sole.
SHOE = [
    (-0.068, 0.010, 0.050, 0.010), (-0.062, 0.022, 0.066, 0.004), (-0.045, 0.031, 0.083, 0.000), (-0.015, 0.0345, 0.091, 0.0), (0.020, 0.0345, 0.092, 0.0), (0.050, 0.036, 0.082, 0.0),
    (0.085, 0.041, 0.066, 0.0), (0.120, 0.0455, 0.053, 0.0), (0.150, 0.0445, 0.046, 0.002), (0.175, 0.036, 0.040, 0.007), (0.190, 0.024, 0.034, 0.012), (0.197, 0.010, 0.028, 0.016),
]
BALL = 0.112


def shoe(rig, side):
    """A low trainer with a worn pale sole, on the foot at `side`."""
    tag = "r" if side > 0 else "l"
    foot_x = side * 0.080

    def middle(y):
        # The foot curves in towards the big toe.
        return foot_x - side * 0.010 * smoothstep(y, 0.07, 0.19) + side * 0.004 * smoothstep(y, 0.0, 0.1) * (1 - smoothstep(y, 0.12, 0.19))

    def section(y, a, lift=0.0):
        """A point on the upper. `a` runs over the instep, from the right side at 0 to the left at pi."""
        width, top, ground = sample(SHOE, y)
        low = ground + 0.012
        c, s = math.cos(a), math.sin(a)
        # Full at the sides and narrower along the instep.
        narrow = 1 - 0.42 * max(0, s) ** 1.6 * (1 - smoothstep(y, 0.10, 0.17))
        return Vector((middle(y) + c * (width * narrow * 0.97 + lift), y, low + (top - low) * (0.5 + 0.5 * s) ** 0.85 + lift * s))

    def sole(y, sides=36):
        width, _, ground = sample(SHOE, y)
        thick = 0.020 + 0.009 * (1 - smoothstep(y, -0.02, 0.09))
        flat = [oval(2 * math.pi * j / sides, 1, 1, 1, 5) for j in range(sides)]
        return [(middle(y) + x * (width + 0.0035 - 0.0015 * z), y * 1.012, ground + thick * (0.5 + 0.5 * z)) for x, z in flat]

    skin = Part(f"upper_{tag}")
    along = [SHOE[0][0] + (SHOE[-1][0] - SHOE[0][0]) * (1 - math.cos(math.pi * i / 44)) / 2 for i in range(45)]
    loft(skin, [[section(y, 2 * math.pi * j / 36) for j in range(36)] for y in along], "glove", 36)
    skin.tube([(foot_x, -0.012, 0.070), (foot_x, -0.006, 0.100)], [0.034, 0.033], "glove", 28)
    obj = skin.build()
    fuse(obj, 0.0028, 4, 0.4)
    for polygon in obj.data.polygons:
        polygon.material_index = 0
    layer = obj.data.uv_layers.active or obj.data.uv_layers.new(name="UVMap")
    for loop in obj.data.loops:
        p = obj.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv = (p.y, p.z + abs(p.x - foot_x) * 0.6)

    part = Part(f"shoe_{tag}")
    loft(part, [sole(y) for y in along], "cream", 36)
    # The tongue, five laces and a toe guard lie on the upper.
    def patch(ys, start, end, lift, mat, steps=12):
        rows = [[section(y, start + (end - start) * k / steps, lift) for k in range(steps + 1)] for y in ys]
        n = steps + 1
        part.add([p for row in rows for p in row], [(i * n + k, i * n + k + 1, i * n + k + n + 1, i * n + k + n) for i in range(len(rows) - 1) for k in range(steps)], mat, True)

    patch([0.026 + 0.072 * i / 8 for i in range(9)], 1.0, math.pi - 1.0, 0.0012, "glove_light")
    patch([0.150 + 0.042 * i / 8 for i in range(9)], 0.0, math.pi, 0.0010, "glove_light")
    for i in range(5):
        y = 0.036 + 0.0135 * i
        lean = 0.004 * (1 if i % 2 else -1)
        part.tube([section(y + lean * (k / 4 - 1), 0.85 + (math.pi - 1.7) * k / 8, 0.0030) for k in range(9)], 0.0023, "cream", 7)
    collar = [(foot_x + math.cos(a) * 0.0315, -0.009 + math.sin(a) * 0.033, 0.0965 + 0.007 * math.sin(a) ** 2) for a in (2 * math.pi * j / 28 for j in range(29))]
    part.tube(collar, 0.0042, "glove", 8, caps=False)
    details = part.build()

    def flex(p):
        toe = smoothstep(p.y, BALL - 0.022, BALL + 0.022)
        return {f"toe_{tag}": toe, f"foot_{tag}": 1 - toe}

    for each in (obj, details):
        skin_to(each, rig, flex)

    leg = Part(f"ankle_{tag}")
    leg.tube([(foot_x, -0.006, 0.085), (foot_x, -0.006, 0.112), (foot_x, -0.005, 0.128), (foot_x, -0.005, 0.129)], [0.0315, 0.0300, 0.0310, 0.029], "ink", 24, caps=False)
    leg.tube([(foot_x, -0.005, 0.118), (foot_x, -0.004, 0.150), (foot_x, -0.004, 0.200)], [0.0285, 0.0290, 0.0340], "skin", 24, caps=False)
    skin_to(leg.build(), rig, body_weights)


def build_body():
    """Everything of Pim but the arms, as one body in cloth with bones from the chest to the toes."""
    data = bpy.data.armatures.new("pim_body")
    rig = bpy.data.objects.new("pim_body", data)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    joints = {"hips": (0, 0, HIP), "waist": (0, 0, WAIST), "chest": (0, 0, SHOULDER)}
    for tag, side in (("r", 1), ("l", -1)):
        joints |= {
            f"groin_{tag}": (side * HIP_X, 0, HIP), f"thigh_{tag}": (side * HIP_X, 0, HIP), f"knee_{tag}": (side * KNEE_X, 0, KNEE), f"shin_{tag}": (side * KNEE_X, 0, KNEE),
            f"foot_{tag}": (side * 0.080, 0, ANKLE), f"toe_{tag}": (side * 0.080, BALL, 0.012),
        }
    # Every bone rests upright and unparented, because the game places each one directly.
    for label, at in joints.items():
        bone = data.edit_bones.new(label)
        bone.head, bone.tail = at, Vector(at) + Vector((0, 0, 0.05))
    bpy.ops.object.mode_set(mode="OBJECT")
    clothes(rig)
    belt(rig)
    jacket(rig)
    for side in (1, -1):
        shoe(rig, side)
    return rig
