"""The hillside homes: rooms behind glass, doors, a greenhouse, and everything that grows on the terraces."""

import math
import random
from functools import partial

import kit
from kit import Part, bezier
from mathutils import Vector

TAU = 2 * math.pi
kit.PALETTE |= {
    "cast": "#a3988a", "room_wall": "#b99a72", "room_wood": "#6b452c", "room_cloth": "#c9b594", "room_dark": "#3a2a20", "room_leaf": "#a08a2c",
    "foliage": "#4d5b26", "foliage_dark": "#2a361b", "foliage_gold": "#8d8332",
    "petal_white": "#d8d0c0", "petal_violet": "#7a6496", "petal_pink": "#b06a7c",
    "terracotta": "#a35a3a", "bulb": "#ffa040", "steps": "#6d6a5e", "tomato": "#b4311a", "door_teal": "#3d6a6c", "door_blue": "#46647c", "homes_shutter": "#40513f", "homes_iron": "#3b3432",
}


# ---------------------------------------------------------------- rooms
def sheet(part, corner, u, v, mat, step=0.45):
    """A flat sheet from a corner along u and v, in small squares so that lamplight can fall off across it. Its front is u x v."""
    corner, u, v = Vector(corner), Vector(u), Vector(v)
    nu, nv = max(1, round(u.length / step)), max(1, round(v.length / step))
    verts = [corner + u * (i / nu) + v * (j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    faces = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    return part.add(verts, faces, mat)


def light_up(part, lamps, level=1.0, ambient=0.1):
    """Works out how much light of the lamps falls on everything in the room, and keeps it in the texture coordinates. `level` is how light the walls are on average."""
    walls = []
    for n, face in enumerate(part.faces):
        if not part.mats[n].startswith("room_"):
            continue
        a, b, c = (part.verts[i] for i in face[:3])
        normal = (b - a).cross(c - a).normalized()
        uvs = []
        for i in face:
            light = ambient
            for at, power in lamps:
                to = Vector(at) - part.verts[i]
                light += power * max(0.1, normal.dot(to.normalized())) / (0.3 + to.length_squared)
            uvs.append((light, 0))
        part.uvs[n] = uvs
        if part.mats[n] == "room_wall" or part.mats[n] == "room_leaf":
            walls += [u for u, _ in uvs]
    gain = level * len(walls) / sum(walls) if walls else level
    for n, uvs in enumerate(part.uvs):
        if part.mats[n].startswith("room_"):
            part.uvs[n] = [(min(4, u * gain), v) for u, v in uvs]


def curtain(part, x, y, z, w, h, seed=0):
    verts, faces = [], []
    cols = max(8, round(w / 0.035))
    for r in range(5):
        for c in range(cols + 1):
            u = c / cols
            verts.append((x + w * (u - 0.5), y + math.sin(u * w * 42 + seed) * 0.035, z + h * r / 4))
    for r in range(4):
        for c in range(cols):
            a = r * (cols + 1) + c
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    part.add(verts, faces, "room_cloth", True)


def chair(part, x, y, z, turn=0.0, mat="room_dark"):
    part.at(x, y, z, rz=turn)
    for sx in (-0.2, 0.2):
        part.box((sx, -0.2, 0.22), (0.045, 0.045, 0.44), mat)
        part.box((sx, 0.2, 0.46), (0.045, 0.045, 0.92), mat)
    part.box((0, 0, 0.45), (0.46, 0.46, 0.05), mat)
    for k in range(3):
        part.box((0, 0.21, 0.6 + k * 0.13), (0.4, 0.025, 0.06), mat)
    part.at()


def table(part, x, y, w, d, h=0.74, mat="room_wood"):
    part.box((x, y, h), (w, d, 0.05), mat)
    for sx in (-1, 1):
        for sy in (-1, 1):
            part.box((x + sx * (w / 2 - 0.07), y + sy * (d / 2 - 0.07), h / 2), (0.06, 0.06, h), mat)


def table_lamp(part, x, y, z):
    part.tube([(x, y, z), (x, y, z + 0.05), (x, y, z + 0.28)], [0.09, 0.03, 0.02], "brass", 8)
    part.tube([(x, y, z + 0.24), (x, y, z + 0.5)], [0.19, 0.11], "lamp", 12)
    return ((x, y - 0.1, z + 0.42), 1.5)


def pendant(part, x, y, top, drop):
    part.beam((x, y, top), (x, y, top - drop), 0.015, "homes_iron")
    part.tube([(x, y, top - drop + 0.12), (x, y, top - drop + 0.04), (x, y, top - drop - 0.06)], [0.04, 0.12, 0.25], "brass", 14, caps=False)
    part.tube([(x, y, top - drop - 0.03), (x, y, top - drop - 0.055)], 0.2, "lamp", 12)
    return ((x, y - 0.05, top - drop - 0.2), 1.9)


def shelf_unit(part, x, y, w, h, rng):
    part.box((x, y, h / 2), (w, 0.3, h), "room_wood")
    rows = round(h / 0.38)
    for r in range(rows):
        z = 0.12 + r * (h - 0.1) / rows
        at = x - w / 2 + 0.06
        while at < x + w / 2 - 0.1:
            wide = rng.uniform(0.03, 0.09)
            if rng.random() < 0.86:
                part.box((at, y - 0.17, z + 0.13), (wide * 0.85, 0.05, rng.uniform(0.18, 0.27)), rng.choice(["room_wall", "room_dark", "room_cloth", "room_wood"]))
            at += wide


def glazing(part, w, h, cols, transom, back=0.14, frame="frame"):
    """Slim steel bars across an opening. `cols` are the widths of the panes as shares of the whole."""
    for s in (-1, 1):
        part.box((s * (w / 2 - 0.035), back, h / 2), (0.07, 0.09, h), frame)
    for z in (0.035, h - 0.035):
        part.box((0, back, z), (w, 0.09, 0.07), frame)
    total, x = sum(cols), -w / 2
    for c in cols[:-1]:
        x += w * c / total
        part.box((x, back, h / 2), (0.055, 0.08, h), frame)
    for t in transom:
        part.box((0, back, h * t), (w, 0.07, 0.045), frame)


def room(name, w, h, d, kind, cols=(1, 1), transom=(0.72,), seed=1, sill=0.0):
    """A room behind an opening in a wall, whose lower edge is in the middle at the origin. It faces -Y. `sill` is how high the opening is over the floor."""
    part = Part(name)
    rng = random.Random(seed)
    wide, low, top = w + 0.7, -sill, h + 0.12
    y0 = 0.3
    sheet(part, (-wide / 2, d, low), (wide, 0, 0), (0, 0, top - low), "room_wall")
    side = "room_wood" if kind == "loggia" else "room_wall"
    sheet(part, (-wide / 2, y0, low), (0, d - y0, 0), (0, 0, top - low), side)
    sheet(part, (wide / 2, d, low), (0, y0 - d, 0), (0, 0, top - low), side)
    sheet(part, (-wide / 2, y0, low), (wide, 0, 0), (0, d - y0, 0), "room_wood")
    sheet(part, (-wide / 2, d, top), (wide, 0, 0), (0, y0 - d, 0), "room_wall")
    lamps = []
    if kind == "parlor":
        shelf_unit(part, wide * 0.3, d - 0.2, min(1.7, wide * 0.3), 2.0, rng)
        part.box((-wide * 0.18, d - 0.35, low + 0.4), (1.5, 0.45, 0.8), "room_wood")
        lamps.append(table_lamp(part, -wide * 0.18 + 0.4, d - 0.4, low + 0.8))
        part.box((-wide * 0.2, d - 0.04, 1.75), (0.7, 0.03, 0.5), "room_dark")
        table(part, wide * 0.12, 1.25, 1.2, 0.7)
        lamps.append(table_lamp(part, wide * 0.12, 1.2, low + 0.76))
        chair(part, wide * 0.12 - 1.0, 1.3, low, 1.3)
        chair(part, wide * 0.12 + 1.0, 1.2, low, -1.4)
        part.box((-wide * 0.33, 1.6, low + 0.35), (0.9, 0.9, 0.5), "room_cloth")
        part.box((-wide * 0.33, 2.0, low + 0.65), (0.9, 0.2, 0.7), "room_cloth")
    if kind == "kitchen":
        part.box((0, d - 0.35, low + 0.45), (wide - 0.3, 0.6, 0.9), "room_wood")
        for z in (1.35, 1.75):
            part.box((0, d - 0.15, low + z), (wide * 0.7, 0.24, 0.04), "room_wood")
            for i in range(9):
                part.box((wide * (-0.3 + i * 0.075), d - 0.17, low + z + 0.1), (0.09, 0.12, rng.uniform(0.1, 0.22)), rng.choice(["room_cloth", "room_dark", "room_wall"]))
        table(part, 0.2, 1.4, 1.1, 0.8)
        lamps.append(pendant(part, 0.2, 1.4, top, 0.75))
        chair(part, -0.7, 1.4, low, 1.5)
        for i in range(3):
            part.tube([(-w * 0.32 + i * 0.3, 0.42, 0.0), (-w * 0.32 + i * 0.3, 0.42, 0.16)], [0.06, 0.08], "terracotta", 8)
            shrub(part, (-w * 0.32 + i * 0.3, 0.42, 0.28), (0.12, 0.1, 0.13), 26, rng, 0.09)
    if kind == "bed":
        part.box((-wide * 0.12, d - 0.9, low + 0.3), (1.5, 1.7, 0.5), "room_cloth")
        part.box((-wide * 0.12, d - 0.06, low + 0.7), (1.6, 0.08, 1.2), "room_wood")
        part.box((wide * 0.34, d - 0.3, low + 0.3), (0.45, 0.45, 0.6), "room_wood")
        lamps.append(table_lamp(part, wide * 0.34, d - 0.3, low + 0.6))
        part.box((-wide * 0.12, d - 0.03, 1.75), (0.8, 0.03, 0.5), "room_dark")
    if kind == "loggia":
        # Open to the air in front, with a glazed door and a window at the back.
        part.box((-w * 0.22, d - 0.04, 1.1 + low), (0.95, 0.05, 2.2), "window")
        glass = [(-w * 0.22 - 0.48, 0.07), (-w * 0.22, 0.05), (-w * 0.22 + 0.48, 0.07)]
        for x, t in glass:
            part.box((x, d - 0.08, 1.1 + low), (t, 0.06, 2.2), "room_dark")
        for z in (0.5, 1.3, 2.18):
            part.box((-w * 0.22, d - 0.08, z + low), (1.0, 0.06, 0.06), "room_dark")
        part.box((w * 0.24, d - 0.04, 1.45), (1.3, 0.05, 1.2), "window")
        for x in (-0.65, 0, 0.65):
            part.box((w * 0.24 + x, d - 0.08, 1.45), (0.05, 0.06, 1.25), "room_dark")
        table(part, w * 0.14, d * 0.55, 1.1, 0.7)
        chair(part, w * 0.14 - 0.85, d * 0.55, low, 1.5)
        chair(part, w * 0.14 + 0.85, d * 0.55, low, -1.5)
        if seed % 2:
            lamps.append(pendant(part, w * 0.12, d * 0.55, top, 0.5))
        else:
            lamps.append(table_lamp(part, w * 0.14 + 0.2, d * 0.55, low + 0.76))
            lamps.append(((0, d * 0.5, 2.2), 0.5))
        for x, s in ((-w * 0.4, 0.75), (w * 0.42, 0.6)):
            part.tube([(x, 0.7, low), (x, 0.7, low + 0.32)], [0.13, 0.17], "terracotta", 10)
            shrub(part, (x, 0.7, low + 0.32 + s * 0.6), (0.34, 0.3, s * 0.75), 110, rng, 0.17)
    else:
        glazing(part, w, h, cols, transom)
        if rng.random() < 0.85 or w > 3:
            each = min(0.55, w * 0.17)
            for s in (-1, 1):
                curtain(part, s * (w / 2 - each / 2 + 0.05), 0.42, -min(sill, 0.15), each, h + min(sill, 0.15), rng.uniform(0, 6))
    lamps.append(((0, d * 0.45, top - 0.5), 0.55))
    light_up(part, lamps, {"parlor": 1.25, "kitchen": 1.0, "bed": 0.9, "loggia": 0.32}[kind])
    return part.build()


# ---------------------------------------------------------------- what grows
def blade(part, at, along, up, length, wide, mat, droop=0.25, fine=False):
    """One leaf with a fold down its middle. A fine one also bends along its length."""
    along = Vector(along).normalized()
    side = along.cross(Vector(up)).normalized()
    up = side.cross(along)
    at = Vector(at)
    mid = at + along * length * 0.45 + up * length * 0.04
    tip = at + along * length - up * length * droop
    fold = up * wide * 0.3
    low = at + along * length * 0.28 + up * length * 0.02 + fold * 0.8
    high = at + along * length * 0.68 - up * length * droop * 0.3 + fold
    points = [at, low + side * wide * 0.46, high + side * wide * 0.36, tip, high - side * wide * 0.36, low - side * wide * 0.46]
    if fine:
        points += [mid]
        part.add(points, [(0, 6, 1), (1, 6, 2), (2, 6, 3), (3, 6, 4), (4, 6, 5), (5, 6, 0)], mat)
    else:
        part.add(points, [(0, 3, 2, 1), (0, 5, 4, 3)], mat)


def tint(rng, height, outer):
    """Leaves catch the evening light at the top and outside, and are dark within."""
    k = height * 0.6 + outer * 0.5 + rng.uniform(-0.35, 0.35)
    return "foliage_dark" if k < 0.25 else "foliage" if k < 0.86 else "foliage_gold"


def shrub(part, center, size, count, rng, leaf=0.16, fine=None, mat_of=tint, inner=0.35):
    """Leaves all over a lump. They point outwards and hang a little."""
    c = Vector(center)
    for _ in range(count):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0.25, 1))).normalized()
        outer = rng.uniform(inner, 1) ** 0.5
        bump = 0.82 + 0.3 * kit.noise.noise(d * 1.9 + c * 0.7)
        at = c + Vector((d.x * size[0], d.y * size[1], d.z * size[2])) * outer * bump
        along = d + Vector((rng.gauss(0, 0.55), rng.gauss(0, 0.55), rng.gauss(-0.1, 0.5)))
        up = Vector((rng.gauss(0, 0.4), rng.gauss(0, 0.4), 1))
        s = leaf * rng.uniform(0.7, 1.25)
        mat = mat_of(rng, d.z * 0.5 + 0.5, outer - 0.5)
        if fine is False:
            side = along.cross(up).normalized() * s * 0.32
            part.add([at, at + along * s * 0.4 + side, at + along * s, at + along * s * 0.4 - side], [(0, 1, 2, 3)], mat)
        else:
            blade(part, at, along, up, s, s * 0.52, mat)


def stems(part, foot, crown, count, rng, mat="trunk", thick=0.02):
    for _ in range(count):
        end = Vector(crown) + Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-0.3, 0.3))) * 0.3
        part.tube(bezier(foot, Vector(foot) + Vector((0, 0, 0.3)), end - Vector((0, 0, 0.3)), end, 4), [thick, thick * 0.8, thick * 0.7, thick * 0.5, thick * 0.3], mat, 4)


def bush(seed, blooms=None):
    """A garden shrub about 1.6 m wide and 1.2 m tall."""
    part = Part(f"bush_{seed}")
    rng = random.Random(seed)
    stems(part, (0, 0, 0), (0, 0, 0.7), 4, rng)
    for i in range(5):
        a = TAU * i / 5 + rng.uniform(-0.4, 0.4)
        r = rng.uniform(0.25, 0.5)
        c = (math.cos(a) * r, math.sin(a) * r, rng.uniform(0.35, 0.85))
        shrub(part, c, (0.42, 0.42, 0.38), 70, rng, 0.185)
        if blooms:
            for _ in range(5):
                d = Vector((rng.gauss(0, 1), rng.gauss(-0.4, 1), abs(rng.gauss(0.5, 1)))).normalized()
                flower_head(part, Vector(c) + d * 0.43, 0.085, blooms, rng)
    return part.build()


def hydrangea():
    """Broad leaves and round white heads, 1.5 m wide and 0.8 m tall, for right in front of the eyes."""
    part = Part("hydrangea")
    rng = random.Random(21)
    for _ in range(620):
        x, y = rng.uniform(-0.75, 0.75), rng.gauss(0, 0.2)
        dome = 0.62 * (1 - (x / 0.95) ** 2) * (1 - min(1, abs(y) / 0.6) ** 2)
        z = dome * rng.uniform(0.35, 1.05)
        out = Vector((x * 0.7 + rng.gauss(0, 0.6), y * 2 + rng.gauss(0, 0.6), rng.uniform(-0.1, 0.8)))
        blade(part, (x, y, z), out, (0, 0, 1), rng.uniform(0.11, 0.17), 0.085, tint(rng, z / 0.7, rng.random() * 0.9), 0.3, True)
    # Separate heads stand over the leaves, each a ball of small flowers.
    for x, y, r in ((-0.52, 0.1, 0.075), (-0.33, -0.16, 0.085), (-0.08, 0.08, 0.08), (0.14, -0.2, 0.09), (0.3, 0.14, 0.07), (0.52, -0.08, 0.08)):
        c = Vector((x, y, 0.62 * (1 - (x / 0.95) ** 2) * (1 - (y / 0.6) ** 2) + rng.uniform(0.09, 0.16)))
        part.tube([c - Vector((0, 0, 0.25)), c], 0.006, "foliage", 4, caps=False)
        for i in range(20):
            up = 1 - 1.6 * (i + 0.5) / 20
            a, flat = i * 2.4, math.sqrt(1 - up * up)
            d = Vector((flat * math.cos(a), flat * math.sin(a), up))
            d *= rng.uniform(0.75, 1.2)
            side = d.cross(Vector((0.3, 0.2, 1))).normalized()
            over = d.cross(side)
            for k in range(5):
                t = TAU * k / 5 + i
                blade(part, c + d * r, side * math.cos(t) + over * math.sin(t) + d * 0.35, d, 0.046, 0.044, "petal_white", 0.1)
    return part.build()


def flower_head(part, at, size, mat, rng):
    """A round head of small petals."""
    for _ in range(11):
        d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0.2, 1))).normalized()
        blade(part, Vector(at) + d * size * 0.5, d + Vector((rng.gauss(0, 0.5), rng.gauss(0, 0.5), 0)), (rng.gauss(0, 1), rng.gauss(0, 1), 1), size * 0.75, size * 0.7, mat, 0.1)


def spill():
    """Creeper 2 m wide that grows along an edge and hangs 1.3 m down from it. The edge is at y = 0, z = 0, and it faces -Y."""
    part = Part("spill")
    rng = random.Random(5)
    for i in range(6):
        shrub(part, (-0.85 + i * 0.34, 0.12, 0.12), (0.26, 0.26, 0.2), 22, rng, 0.2)
    for i in range(17):
        x = -0.95 + i * 0.118 + rng.uniform(-0.05, 0.05)
        long = rng.uniform(0.35, 1.35) * (0.6 + 0.4 * math.sin(i * 1.3) ** 2)
        path = bezier((x, 0.1, 0.12), (x, -0.16, 0.12), (x + rng.uniform(-0.1, 0.1), -0.12, -long * 0.4), (x + rng.uniform(-0.15, 0.15), -0.05, -long), 8)
        part.tube(path, 0.006, "trunk", 3, caps=False)
        for k in range(round(long * 11)):
            t = rng.random()
            p = path[min(7, int(t * 8))].lerp(path[min(8, int(t * 8) + 1)], t * 8 % 1)
            blade(part, p, (rng.gauss(0, 0.8), rng.gauss(-0.7, 0.4), rng.gauss(-0.5, 0.4)), (0, -0.6, 1), rng.uniform(0.1, 0.17), 0.09, tint(rng, 0.5 - t * 0.4, rng.random()))
    return part.build()


def climber(mat=None):
    """A plant that climbs 2.6 m up a wall at y = 0, 1.1 m wide. It faces -Y. With blooms it is a wisteria that hangs down from z = 0 instead."""
    part = Part("climber")
    rng = random.Random(9)
    if mat:
        for i in range(9):
            shrub(part, (-1.2 + i * 0.3, -0.05, rng.uniform(-0.02, 0.2)), (0.3, 0.3, 0.2), 60, rng, 0.16)
        for i in range(15):
            x, y, long = -1.25 + i * 0.18, rng.uniform(-0.28, -0.05), rng.uniform(0.35, 0.8)
            for k in range(34):
                t = k / 34
                r = 0.085 * (1 - t) + 0.015
                a = rng.uniform(0, TAU)
                blade(part, (x + math.cos(a) * r * 0.6, y + math.sin(a) * r * 0.6, 0.05 - t * long), (math.cos(a), math.sin(a), -0.6), (0, 0, 1), 0.07, 0.06, mat if rng.random() < 0.85 else "petal_white", 0.2)
        return part.build()
    for s in range(5):
        x = rng.uniform(-0.3, 0.3)
        path = bezier((x, -0.04, 0), (x + rng.uniform(-0.4, 0.4), -0.04, 0.9), (rng.uniform(-0.5, 0.5), -0.05, 1.7), (rng.uniform(-0.55, 0.55), -0.05, 2.6), 10)
        part.tube(path, 0.011, "trunk", 4, caps=False)
        for k in range(75):
            t = rng.random() * 0.999
            p = path[int(t * 10)].lerp(path[int(t * 10) + 1], t * 10 % 1)
            blade(part, p + Vector((rng.gauss(0, 0.09), -rng.uniform(0, 0.1), rng.gauss(0, 0.06))), (rng.gauss(0, 0.8), -0.6, rng.gauss(-0.3, 0.5)), (0, -0.7, 1), rng.uniform(0.1, 0.18), 0.1, tint(rng, t, rng.random()))
    return part.build()


def lavender():
    """A row of purple spikes 1 m wide."""
    part = Part("lavender")
    rng = random.Random(12)
    for _ in range(90):
        x, y = rng.uniform(-0.5, 0.5), rng.gauss(0, 0.14)
        lean = Vector((x * 0.5 + rng.gauss(0, 0.12), y * 1.4 + rng.gauss(0, 0.12), 1)).normalized()
        high = rng.uniform(0.35, 0.62)
        blade(part, (x, y, 0), lean, (1, 0.3, 0), high * 0.8, 0.035, "foliage", 0)
        for k in range(5):
            blade(part, Vector((x, y, 0)) + lean * (high * (0.62 + k * 0.09)), lean + Vector((rng.gauss(0, 0.5), rng.gauss(0, 0.5), 0)), (rng.gauss(0, 1), 1, 0), 0.06, 0.05, "petal_violet", 0)
    return part.build()


def citrus(seed, fruit):
    """A small garden tree about 3 m tall with a round crown."""
    part = Part(f"citrus_{seed}")
    rng = random.Random(seed)
    trunk = bezier((0, 0, 0), (0.12, 0.02, 0.5), (-0.12, 0.05, 0.9), (0.03, 0, 1.35), 6)
    part.tube(trunk, [0.085 - 0.006 * i for i in range(7)], "trunk", 8)
    for i in range(9):
        a = TAU * i / 8 + rng.uniform(-0.3, 0.3)
        r = rng.uniform(0.5, 0.95) if i < 8 else 0
        c = Vector((r * math.cos(a), r * math.sin(a), rng.uniform(1.55, 2.3) if i < 8 else 2.55))
        part.tube(bezier(trunk[4 + i % 3], trunk[6], (c.x * 0.5, c.y * 0.5, c.z - 0.4), c, 4), [0.045, 0.04, 0.03, 0.02, 0.012], "trunk", 5)
        shrub(part, c, (0.56, 0.56, 0.44), 95 if fruit else 60, rng, 0.2)
        for _ in range(5 if fruit else 0):
            d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(-0.2, 0.7))).normalized()
            part.blob(c + Vector((d.x * 0.55, d.y * 0.55, d.z * 0.42)), (0.065,) * 3, "orange", rings=4, sides=7)
    return part.build()


def oak(seed, leaves, leaf, sides):
    """A broad old tree 9 m tall with a flat crown and open branches, for the slope and its ridge."""
    part = Part(f"oak_{seed}")
    rng = random.Random(seed)
    trunk = bezier((0, 0, -1), (0.3, 0.1, 1.2), (-0.5, 0.2, 2.6), (0.2, 0, 4.2), 7)
    part.tube(trunk, [0.36 - 0.025 * i for i in range(8)], "trunk", 7)
    for i in range(9):
        a = TAU * i / 8 + rng.uniform(-0.35, 0.35)
        r = rng.uniform(1.6, 3.2) if i < 8 else 0.4
        c = Vector((r * math.cos(a), r * math.sin(a), 7.6 - r * 0.6 + rng.uniform(-0.6, 0.6)))
        part.tube(bezier(trunk[4 + i % 4], trunk[7], (c.x * 0.6, c.y * 0.6, c.z - 1.6), c, 4), [0.2, 0.15, 0.11, 0.08, 0.04], "trunk", 5)
        # A dark, lumpy heart with leaves all over it reads as a full crown.
        part.blob(c, (1, 1, 0.65), "foliage_dark", bumps=0.5, freq=1.6, seed=i, rings=sides - 3, sides=sides)
        shrub(part, c, (1.5, 1.5, 1.05), leaves, rng, leaf, fine=False, mat_of=lambda r, height, outer: tint(r, height - 0.35, outer - 0.2), inner=0.55)
    return part.build()


def pot(part, x, y, r, h):
    part.tube([(x, y, 0), (x, y, 0.02), (x, y, h * 0.8), (x, y, h * 0.8), (x, y, h), (x, y, h)], [r * 0.6, r * 0.72, r * 0.95, r * 1.08, r * 1.1, r * 0.9], "terracotta", 20, caps=False)
    part.tube([(x, y, h * 0.9), (x, y, h * 0.92)], r * 0.95, "soil", 14)
    part.tube([(x, y, 0.0), (x, y, 0.03)], [r * 0.92, r * 0.98], "terracotta", 18)


kit.PALETTE["soil"] = "#33271d"


def tomatoes():
    """Tomatoes tied to canes in a clay pot, 1.7 m tall."""
    part = Part("tomatoes")
    rng = random.Random(4)
    pot(part, 0, 0, 0.26, 0.46)
    canes = [(-0.12, 0.02, 0.1), (0.14, -0.06, -0.07)]
    for x, y, lean in canes:
        part.tube([(x, y, 0.35), (x + lean, y, 1.72)], 0.014, "room_cloth", 6)
    for s in range(11):
        x, y, lean = canes[s % 2]
        a = rng.uniform(0, TAU)
        reach = rng.uniform(0.05, 0.34)
        top = Vector((x + lean + math.cos(a) * reach, y + math.sin(a) * reach, rng.uniform(1.25, 1.95)))
        path = bezier((x, y, 0.42), (x, y, 0.9), (x + lean, y, 1.2), top, 10)
        part.tube(path, [0.011 - 0.0006 * i for i in range(11)], "foliage", 5, caps=False)
        for k in range(13):
            t = 0.12 + 0.88 * k / 13
            p = path[int(t * 9.99)]
            b = rng.uniform(0, TAU)
            out = Vector((math.cos(b), math.sin(b), rng.uniform(-0.1, 0.35))).normalized()
            long = rng.uniform(0.14, 0.26)
            part.tube([p, p + out * long], 0.004, "foliage", 3, caps=False)
            side = out.cross(Vector((0, 0, 1))).normalized()
            for q, way in ((0.45, side), (0.5, -side), (0.8, side), (0.85, -side), (1, out)):
                size = rng.uniform(0.09, 0.145)
                blade(part, p + out * long * q, way * 0.8 + out * 0.5 + Vector((0, 0, rng.uniform(-0.45, 0.05))), (0, 0, 1), size, size * 0.6, tint(rng, t * 0.75, rng.random() * 0.9), 0.3, True)
    for x, y, z in ((-0.17, -0.2, 1.0), (-0.07, -0.24, 0.84), (0.13, -0.23, 1.02), (0.02, -0.25, 1.3), (0.22, -0.2, 0.86), (0.1, -0.24, 0.72), (-0.2, 0.1, 1.2), (-0.24, -0.12, 0.7), (0.27, 0.05, 1.14)):
        part.blob((x, y, z), (0.058, 0.058, 0.05), "tomato", rings=8, sides=12)
        for k in range(5):
            a = TAU * k / 5
            blade(part, (x, y, z + 0.046), (math.cos(a), math.sin(a), 0.1), (0, 0, 1), 0.045, 0.016, "foliage", 0.2)
    return part.build()


def potted(seed):
    """A low plant with broad leaves in a clay pot, 0.8 m tall."""
    part = Part(f"potted_{seed}")
    rng = random.Random(seed)
    pot(part, 0, 0, 0.19, 0.34)
    for _ in range(95):
        a, h = rng.uniform(0, TAU), rng.uniform(0.35, 0.66)
        r = 0.05 + 0.13 * rng.random()
        out = Vector((math.cos(a), math.sin(a), rng.uniform(-0.1, 0.8)))
        blade(part, (math.cos(a) * r, math.sin(a) * r, h), out, (0, 0, 1), rng.uniform(0.1, 0.16), 0.085, tint(rng, (h - 0.3) * 2.2, rng.random()), 0.3, True)
    return part.build()


# ---------------------------------------------------------------- joinery and iron
def door(mat):
    """A panelled door 0.92 m wide and 2.1 m high, set 16 cm into the wall over a worn step. It faces -Y; the wall is at y = 0."""
    part = Part("door")
    part.box((0, 0.2, 1.05), (0.92, 0.05, 2.1), mat)
    for x in (-0.41, 0, 0.41):
        part.box((x, 0.165, 1.05), (0.1 if x else 0.08, 0.03, 2.1), mat)
    for z in (0.12, 0.82, 1.5, 2.03):
        part.box((0, 0.165, z), (0.92, 0.03, 0.14 if z != 0.12 else 0.24), mat)
    for x in (-0.205, 0.205):
        for z, h in ((0.49, 0.44), (1.16, 0.46), (1.77, 0.28)):
            part.box((x, 0.172, z), (0.2, 0.03, h), mat, 1)
    for s in (-1, 1):
        part.box((s * 0.51, 0.13, 1.07), (0.1, 0.24, 2.14), "cast")
        part.box((s * 0.455, 0.17, 1.05), (0.03, 0.06, 2.1), mat)
    part.box((0, 0.13, 2.17), (1.12, 0.24, 0.14), "cast")
    part.box((-0.41, 0.145, 1.02), (0.05, 0.015, 0.2), "brass")
    part.tube([(-0.41, 0.15, 1.04), (-0.41, 0.1, 1.04)], 0.012, "brass", 8)
    part.blob((-0.41, 0.085, 1.04), (0.036, 0.03, 0.036), "brass", rings=8, sides=12)
    part.box((0, 0.0, 0.0), (1.2, 0.36, 0.28), "steps")
    return part.build()


kit.PALETTE["limestone"] = "#b3a68c"


def wall_lamp():
    """An enamel lamp on a bent arm, 0.45 m out from a wall at y = 0. It faces -Y, and its bulb is at z = 0."""
    part = Part("wall_lamp")
    part.tube([(0, 0, 0.32), (0, -0.03, 0.32)], 0.075, "homes_iron", 14)
    part.tube(bezier((0, -0.02, 0.34), (0, -0.1, 0.62), (0, -0.42, 0.66), (0, -0.44, 0.3), 14), 0.014, "homes_iron", 8)
    part.tube([(0, -0.44, 0.33), (0, -0.44, 0.25), (0, -0.44, 0.19), (0, -0.44, 0.13)], [0.035, 0.05, 0.07, 0.17], "homes_iron", 18, caps=False)
    part.tube([(0, -0.44, 0.14), (0, -0.44, 0.0), (0, -0.44, -0.05)], [0.06, 0.055, 0.03], "bulb", 12)
    for i in range(6):
        a = TAU * i / 6
        part.tube([(math.cos(a) * 0.075, -0.44 + math.sin(a) * 0.075, 0.14), (math.cos(a) * 0.07, -0.44 + math.sin(a) * 0.07, -0.05)], 0.004, "homes_iron", 4)
    part.tube([(0, -0.44, -0.05), (0, -0.44, -0.065)], 0.072, "homes_iron", 12)
    return part.build()


def shutter():
    """One louvred shutter 0.55 m wide and 2.6 m high, standing open. It faces -Y with its hinge at the origin and reaches along +X."""
    part = Part("shutter")
    for x in (0.035, 0.515):
        part.box((x, 0, 1.3), (0.07, 0.05, 2.6), "homes_shutter")
    for z in (0.05, 1.3, 2.55):
        part.box((0.275, 0, z), (0.5, 0.05, 0.1), "homes_shutter")
    for i in range(44):
        z = 0.13 + i * 0.0545
        if abs(z - 1.3) < 0.07:
            continue
        part.add([(0.07, -0.02, z), (0.48, -0.02, z), (0.48, 0.02, z + 0.045), (0.07, 0.02, z + 0.045)], [(0, 1, 2, 3)], "homes_shutter")
    return part.build()


def greenhouse():
    """A glazed house 4.4 m long along X, 3 m deep and 2.9 m to its ridge, full of plants and lit from inside."""
    part = Part("greenhouse")
    rng = random.Random(6)
    w, d, eave, ridge = 4.4, 3.0, 1.75, 2.85
    part.box((0, 0, 0.12), (w + 0.1, d + 0.1, 0.24), "concrete")
    bar = partial(part.beam, mat="zinc")
    for i in range(6):
        x = -w / 2 + w * i / 5
        for s in (-1, 1):
            bar((x, s * d / 2, 0.2), (x, s * d / 2, eave), 0.06)
            bar((x, s * d / 2, eave), (x, 0, ridge), 0.055)
    for s in (-1, 1):
        for z in (0.24, 1.0, eave):
            bar((-w / 2, s * d / 2, z), (w / 2, s * d / 2, z), 0.05 if z == 1.0 else 0.08)
            bar((s * w / 2, -d / 2, z), (s * w / 2, d / 2, z), 0.05 if z == 1.0 else 0.08)
        bar((-w / 2, s * d / 4, (eave + ridge) / 2), (w / 2, s * d / 4, (eave + ridge) / 2), 0.03)
        for y in (-d / 6, d / 6):
            bar((s * w / 2, y, 0.2), (s * w / 2, y, eave + (ridge - eave) * 0.66), 0.05)
    bar((-w / 2 - 0.05, 0, ridge), (w / 2 + 0.05, 0, ridge), 0.1)
    # Old glass on the roof has gone cloudy.
    for s in (-1, 1):
        for i in range(5):
            x0, x1 = -w / 2 + w * i / 5, -w / 2 + w * (i + 1) / 5
            for a, b in ((0, 0.5), (0.5, 1)):
                if rng.random() < 0.15:
                    quad = [(x, s * d / 2 * (1 - t), eave + (ridge - eave) * t + 0.02) for x, t in ((x0, a), (x1, a), (x1, b), (x0, b))]
                    part.add(quad, [(0, 1, 2, 3)], "clouded")
    for s in (-1, 1):
        part.box((0, s * 0.95, 0.55), (w - 0.5, 0.7, 0.08), "room_wood")
        for i in range(8):
            x = -w / 2 + 0.5 + i * 0.48
            part.tube([(x, s * 0.95, 0.6), (x, s * 0.95, 0.78)], [0.08, 0.11], "terracotta", 8)
            shrub(part, (x, s * 0.95, 1.05 + rng.uniform(-0.05, 0.25)), (0.24, 0.26, rng.uniform(0.25, 0.5)), 60, rng, 0.17, mat_of=lambda *_: rng.choice(("room_leaf", "room_leaf", "foliage")))
    # Tall plants in the middle reach up under the roof.
    for i in range(7):
        shrub(part, (-w / 2 + 0.5 + i * 0.56, 0, 1.75 + rng.uniform(-0.25, 0.2)), (0.32, 0.6, 0.6), 80, rng, 0.24, mat_of=lambda *_: rng.choice(("room_leaf", "room_leaf", "room_leaf", "foliage")))
    lamps = []
    for x in (-1.1, 1.1):
        part.beam((x, 0, ridge), (x, 0, 1.95), 0.015, "homes_iron")
        part.blob((x, 0, 1.85), (0.1, 0.1, 0.11), "lamp", rings=8, sides=10)
        lamps.append(((x, 0, 1.8), 1.0))
    sheet(part, (-w / 2 + 0.05, -d / 2 + 0.05, 0.25), (w - 0.1, 0, 0), (0, d - 0.1, 0), "room_wood")
    light_up(part, lamps, 1.7)
    return part.build()


kit.PALETTE["clouded"] = "#8c93a0"


def pergola():
    """A vine on a timber frame, 4 m along X, 3 m deep and 2.4 m tall, with a table under it."""
    part = Part("pergola")
    rng = random.Random(15)
    for x in (-1.9, 0, 1.9):
        for y in (-1.4, 1.4):
            part.beam((x, y, 0), (x, y, 2.3), 0.11, "trunk")
        part.beam((x, -1.75, 2.32), (x, 1.75, 2.32), 0.1, "trunk")
    for i in range(7):
        y = -1.5 + i * 0.5
        part.beam((-2.2, y, 2.42), (2.2, y, 2.42), 0.06, "trunk")
    for i in range(26):
        shrub(part, (rng.uniform(-2.1, 2.1), rng.uniform(-1.6, 1.6), 2.55), (0.42, 0.42, 0.17), 58, rng, 0.17)
    for i in range(16):
        x, y = rng.choice(((rng.uniform(-2.1, 2.1), -1.7), (rng.choice((-2.2, 2.2)), rng.uniform(-1.6, 1.6))))
        shrub(part, (x, y, 2.35 - rng.uniform(0, 0.3)), (0.18, 0.18, 0.3), 26, rng, 0.14)
    table(part, 0.2, 0, 1.5, 0.8, mat="trunk")
    for x, y, t in ((-0.9, 0, 1.57), (1.3, 0, -1.57), (0.2, -0.75, 3.14), (0.3, 0.75, 0)):
        chair(part, x, y, 0, t, "trunk")
    return part.build()


# ---------------------------------------------------------------- washing
def garment(part, x, w, h, mat, sleeves, seed, line, pegs, calm=1):
    """A cloth hung from the line by pegs. Its first texture coordinate runs across it and the second from hem to line."""
    rng = random.Random(seed)
    rows, cols = 12, 14 if not sleeves else 10
    turn = rng.uniform(0, 6)
    verts, uvs, faces = [], [], []
    for r in range(rows + 1):
        v = r / rows
        for c in range(cols + 1):
            u = c / cols
            at = x + w * (0.5 + (u - 0.5) * (1 - 0.05 * math.sin(math.pi * v)))
            sag = 0.09 * math.sin(math.pi * u * (pegs - 1)) ** 2 * (1 - 0.5 * v) if pegs > 1 else 0
            fold = math.sin(u * TAU * 1.5 + turn + v) * 0.05 + math.sin(u * TAU * 3 + turn * 2 - v * 2) * (0.03 * v if sleeves else 0.045)
            verts.append((at, fold * (0.2 + v), line(at) - sag * w * 0.8 - h * v - 0.05 * math.sin(u * 5 + turn) * v))
            uvs.append((u, 1 - v * calm * min(1, h / 1.2)))
    for r in range(rows):
        for c in range(cols):
            a = r * (cols + 1) + c
            faces.append((a, a + 1, a + cols + 2, a + cols + 1))
    part.add(verts, faces, mat, True, uvs)
    for s in (-1, 1) if sleeves else ():
        # Each sleeve grows out of the side of the shirt and hangs from the shoulder.
        c = 0 if s < 0 else cols
        inner = [Vector(verts[r * (cols + 1) + c]) for r in range(5)]
        quad, quv = [], []
        for q in range(4):
            t = q / 3
            for r, base in enumerate(inner):
                quad.append(base + Vector((s * w * 0.36 * t * (1 - 0.09 * r), 0.02 * math.sin(t * 5 + turn), -w * 0.42 * t * (1 - r * 0.07))))
                quv.append((0, 1 - (r / rows + 0.14 * t) * calm * min(1, h / 1.2)))
        part.add(quad, [(q * 5 + r, q * 5 + r + 1, q * 5 + r + 6, q * 5 + r + 5) for q in range(3) for r in range(4)], mat, True, quv)
    for k in range(pegs):
        at = x + w * (0.04 + 0.92 * (k / (pegs - 1) if pegs > 1 else 0.5))
        part.box((at, 0, line(at) + 0.01), (0.018, 0.035, 0.1), "peg")


kit.PALETTE |= {"peg": "#b48a55", "linen": "#cdc3b2", "sheet_red": "#a8301c", "rope": "#a8916c"}


def washing(long, rise, sag, items, calm=1):
    """Washing along +X on a line from the origin to `long` meters away and `rise` meters up."""
    part = Part("washing")
    line = lambda x: rise * x / long - 4 * sag * (x / long) * (1 - x / long)
    part.tube([(long * i / 24, 0, line(long * i / 24)) for i in range(25)], 0.011, "rope", 6)
    for n, (x, w, h, mat, sleeves, pegs) in enumerate(items):
        garment(part, x, w, h, mat, sleeves, n + 3, line, pegs, calm)
    return part.build()


def post(high):
    """A steel post on a bolted plate, with a cap and a hook."""
    part = Part("post")
    part.box((0, 0, 0.012), (0.3, 0.3, 0.025), "homes_iron")
    for x in (-0.11, 0.11):
        for y in (-0.11, 0.11):
            part.tube([(x, y, 0.02), (x, y, 0.055)], 0.018, "homes_iron", 6)
    part.tube([(0, 0, 0.02), (0, 0, 0.07), (0, 0, 0.08), (0, 0, high)], [0.062, 0.058, 0.04, 0.04], "homes_iron", 14)
    part.tube([(0, 0, high - 0.1), (0, 0, high - 0.08), (0, 0, high - 0.03), (0, 0, high - 0.01)], [0.045, 0.062, 0.062, 0.045], "homes_iron", 14)
    part.blob((0, 0, high + 0.01), (0.05, 0.05, 0.04), "homes_iron", rings=6, sides=12)
    return part.build()


MODELS = {
    "hillside-homes-parlor": partial(room, "parlor", 5.4, 2.7, 3.4, "parlor", (1, 1, 1.35, 1.35, 1), (0.74,), 3),
    "hillside-homes-tall": partial(room, "tall", 2.6, 2.5, 3.2, "parlor", (1, 1.2, 1), (0.7,), 8),
    "hillside-homes-kitchen": partial(room, "kitchen", 2.8, 1.5, 3.2, "kitchen", (1, 1, 1), (0.68,), 5, 0.95),
    "hillside-homes-bedroom": partial(room, "bedroom", 1.7, 1.7, 3.0, "bed", (1, 1), (0.7,), 6, 0.8),
    "hillside-homes-loggia-0": partial(room, "loggia", 4.8, 2.65, 2.6, "loggia", seed=2),
    "hillside-homes-loggia-1": partial(room, "loggia", 4.8, 2.65, 2.6, "loggia", seed=3),
    "hillside-homes-bush": partial(bush, 1),
    "hillside-homes-bush-white": partial(bush, 3, "petal_white"),
    "hillside-homes-bush-pink": partial(bush, 7, "petal_pink"),
    "hillside-homes-hydrangea": hydrangea,
    "hillside-homes-spill": spill,
    "hillside-homes-climber": climber,
    "hillside-homes-wisteria": partial(climber, "petal_violet"),
    "hillside-homes-lavender": lavender,
    "hillside-homes-citrus": partial(citrus, 5, True),
    "hillside-homes-olive": partial(citrus, 11, False),
    "hillside-homes-oak": partial(oak, 2, 105, 0.42, 8),
    # The same tree from afar.
    "hillside-homes-oak-far": partial(oak, 2, 38, 0.66, 6),
    "hillside-homes-tomatoes": tomatoes,
    "hillside-homes-potted": partial(potted, 3),
    "hillside-homes-door-teal": partial(door, "door_teal"),
    "hillside-homes-door-blue": partial(door, "door_blue"),
    "hillside-homes-wall-lamp": wall_lamp,
    "hillside-homes-shutter": shutter,
    "hillside-homes-greenhouse": greenhouse,
    "hillside-homes-pergola": pergola,
    "hillside-homes-post-near": partial(post, 2.26),
    "hillside-homes-post-far": partial(post, 2.9),
    # From the near post by the stair to the one by the tomatoes.
    "hillside-homes-washing-near": partial(washing, 3.38, 0.45, 0.2, [(0.2, 0.14, 0.34, "linen", True, 2), (0.5, 0.17, 0.38, "linen", True, 2), (0.84, 0.14, 0.33, "linen", True, 2), (1.7, 1.25, 1.1, "sheet_red", False, 3)]),
    # From the near post out over the stair to the garden.
}
