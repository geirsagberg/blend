"""What stands on the Lift Court of the First Deck: the winding house with its engine, the steel of the headframes, what the attendants need, and goods for the theater's trades."""
import random
from functools import partial
from math import atan as arctan, cos, hypot, pi, sin, sqrt, tau

import bpy
import kit
from kit import Part, bezier, rounded_path
from mathutils import Matrix, Vector
from train import lathe

GREEN, JOINT, ENGINE = "lift_green", "lift_joint", "engine_green"
kit.PALETTE |= {
    GREEN: "#4a5c50", JOINT: "#4a5c50", ENGINE: "#2b4436", "close_lift_green": "#4a5c50", "close_lift_joint": "#4a5c50",
    "cable": "#3a3631", "deck_green": "#40584a", "lime": "#b7ab95", "tread": "#4a4744", "kerb_stone": "#a89c86",
    "voussoir": "#8a4a36", "sooty_glass": "#3a4038", "bright_glass": "#b9b9a0", "crate_pine": "#92704c", "crate_dark": "#7a5a3b", "close_ink": "#17151b", "close_iron": "#23272b",
    "signal_red": "#b3201a", "signal_green": "#2f9a5c", "lamp_glass": "#ffd9a0", "chalk": "#d8d5c8", "olive_leaf": "#6f7a58", "olive_leaf_pale": "#98a083", "rosemary_leaf": "#46573c", "court_flags": "#8f8778", "roof_lead": "#4b4d4c",
    "cast_iron": "#2c302f", "leather_case": "#6d3a22", "tin_red": "#a3231d", "tin_blue": "#2f5f8a", "tin_gold": "#c98f1e",
}


# ---------------------------------------------------------------- tools
class Joinery(Part):
    """A model of sawn boards. The grain follows the longest side of each, and each shows a piece of one plank in the texture."""
    PLANKS = (.113, .223, .335, .447, .56, .672, .785, .897)

    def add(self, verts, faces, mat, smooth=False, uvs=None):
        if mat not in ("crate_pine", "crate_dark"):
            return super().add(verts, faces, mat, smooth, uvs)
        verts = [Vector(v) for v in verts]
        grain = max((verts[b] - verts[a] for face in faces for a, b in zip(face, face[1:])), key=lambda edge: edge.length).normalized()
        rng = random.Random(len(self.verts))
        plank, start = rng.choice(self.PLANKS), rng.random()
        for face in faces:
            spots = [verts[i] for i in face]
            normal = (spots[1] - spots[0]).cross(spots[2] - spots[1]).normalized()
            across = normal.cross(grain) if abs(normal.dot(grain)) < .7 else normal.orthogonal()
            side = [v.dot(across) for v in spots]
            low, wide = min(side), max(.001, max(side) - min(side))
            super().add(spots, [tuple(range(len(spots)))], mat, smooth, [(plank + ((d - low) / wide - .5) * min(.09, wide), start + v.dot(grain)) for d, v in zip(side, spots)])


def prism(p, f, outline, d0, d1, mat):
    """A flat outline of (u, z) in the plane of a wall, from depth `d0` out to `d1`. `f` turns u, z and depth into a place."""
    n = len(outline)
    verts = [f(u, z, d) for d in (d0, d1) for u, z in outline]
    p.add(verts, [tuple(range(n))[::-1], tuple(range(n, 2 * n)), *[(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]], mat)


def plate(p, f, u0, u1, z0, z1, d0, d1, mat):
    prism(p, f, [(u0, z0), (u1, z0), (u1, z1), (u0, z1)], d0, d1, mat)


def strip(p, f, a, b, wide, d0, d1, mat):
    """A bar in the plane of a wall from one spot to another."""
    (ua, za), (ub, zb) = a, b
    long = hypot(ub - ua, zb - za)
    x, y = -(zb - za) / long * wide / 2, (ub - ua) / long * wide / 2
    prism(p, f, [(ua - x, za - y), (ub - x, zb - y), (ub + x, zb + y), (ua + x, za + y)], d0, d1, mat)


def arc(c, spring, r, n=16):
    return [(c - r * cos(pi * i / n), spring + r * sin(pi * i / n)) for i in range(n + 1)]


def brick_wall(p, f, u0, u1, top, holes, thick, outside, inside):
    """A wall with round-headed holes, each given by its middle, width, sill and where its arch springs. `top` gives the height at a spot."""
    def quad(a, b, low, high, at):
        for d, mat in ((0, outside), (-thick, inside)):
            p.add([f(a, low[0], d), f(b, low[1], d), f(b, high[1], d), f(a, high[0], d)], [(0, 1, 2, 3)], mat)

    edges = sorted({u0, u1, *([0.0] if u0 < 0 < u1 else []), *[c + s * w / 2 for c, w, _, _ in holes for s in (-1, 1)]})
    for a, b in zip(edges, edges[1:]):
        hole = next((h for h in holes if h[0] - h[1] / 2 < (a + b) / 2 < h[0] + h[1] / 2), None)
        if not hole:
            quad(a, b, (0, 0), (top(a), top(b)), 0)
    for c, w, sill, spring in holes:
        r = w / 2
        curve = arc(c, spring, r)
        if sill > 0:
            quad(c - r, c + r, (0, 0), (sill, sill), 0)
        for (ua, za), (ub, zb) in zip(curve, curve[1:]):
            quad(ua, ub, (za, zb), (top(ua), top(ub)), 0)
        outline = [(c - r, sill), *curve, (c + r, sill)]
        for (ua, za), (ub, zb) in zip(outline, outline[1:]):
            p.add([f(ua, za, 0), f(ub, zb, 0), f(ub, zb, -thick), f(ua, za, -thick)], [(0, 1, 2, 3)], "voussoir")


def brick_arch(p, f, c, spring, r, rings=2, proud=.025):
    """The bricks that stand around an arch, ring upon ring, each with its joints."""
    for k in range(rings):
        low, high = r + k * .118, r + k * .118 + .108
        count = round(pi * (low + high) / 2 / .078)
        for i in range(count):
            a, b = [pi * (i + s) / count for s in (.07, .93)]
            jut = proud + .004 * ((i * 7 + k * 3) % 4 - 1.5)
            prism(p, f, [(c - q * cos(t), spring + q * sin(t)) for q, t in ((low, a), (high, a), (high, b), (low, b))], -.05, jut, "voussoir")


def glazed(p, f, c, w, sill, spring, d=-.16):
    """An iron window with a round head. The glass is dull with soot outside and bright with daylight inside."""
    r = w / 2
    curve = arc(c, spring, r - .02)
    pane = [(c - r, sill), *curve, (c + r, sill)]
    for depth, mat in ((d, "sooty_glass"), (d - .03, "bright_glass")):
        p.add([f(u, z, depth) for u, z in pane], [tuple(range(len(pane)))], mat)
    for a, b in zip(curve, curve[1:]):
        strip(p, f, a, b, .055, d - .05, d + .035, GREEN)
    for s in (-1, 1):
        strip(p, f, (c + s * (r - .025), sill), (c + s * (r - .025), spring), .05, d - .05, d + .035, GREEN)
    plate(p, f, c - r, c + r, sill, sill + .06, d - .05, d + .035, GREEN)
    across = max(3, round(w / .27))
    for i in range(1, across):
        u = c - r + w * i / across
        plate(p, f, u - .011, u + .011, sill, spring + sqrt(max(0, r * r - (u - c) ** 2)), d - .045, d + .022, GREEN)
    rows = round((spring + r - sill) / .36)
    for i in range(1, rows):
        z = sill + (spring + r - sill) * i / rows
        half = r if z <= spring else sqrt(max(0, r * r - (z - spring) ** 2))
        thick = .02 if abs(z - spring) < .19 else .011
        plate(p, f, c - half, c + half, z - thick, z + thick, d - .045, d + .022, GREEN)


def flag_sill(p, f, c, w, sill):
    plate(p, f, c - w / 2 - .1, c + w / 2 + .1, sill - .13, sill, -.18, .09, "limestone")


def rivet(p, at, out, mat, r=.018):
    lathe(p, at, out, [(0, r), (r * .55, r * .72), (r * .8, 0)], mat, 6)


def lettering(p, text, size, place, mat="close_ink", stencil=True):
    """Letters lying in the plane z = 0 of `place`, centered. A stencil leaves bridges, so that no letter loses its middle."""
    curve = bpy.data.curves.new("letters", "FONT")
    curve.body, curve.size, curve.align_x, curve.resolution_u = text, size, "CENTER", 2
    curve.space_character = 1.12
    made = bpy.data.objects.new("letters", curve)
    bpy.context.scene.collection.objects.link(made)
    bpy.context.view_layer.update()
    mesh = made.to_mesh()
    tris = [[Vector(mesh.vertices[i].co) for i in polygon.vertices] for polygon in mesh.polygons]
    made.to_mesh_clear()
    bpy.data.objects.remove(made)
    if stencil:
        # Two thin bands across all letters stay bare wood.
        for z in (size * .2, size * .5):
            low, high = z - size * .016, z + size * .016
            tris = [part for tri in tris for part in (clip(tri, low, -1), clip(tri, high, 1)) if len(part) > 2]
    for tri in tris:
        p.add([place @ Vector((v.x, v.y, 0)) for v in tri], [tuple(range(len(tri)))], mat)


def clip(face, line, side):
    """What is left of a flat face on one side of a level line."""
    out = []
    for a, b in zip(face, face[1:] + face[:1]):
        da, db = (a.y - line) * side, (b.y - line) * side
        if da >= 0:
            out.append(a)
        if da * db < 0:
            out.append(a.lerp(b, da / (da - db)))
    return out


def upright(x, y, z, turn=0.0):
    """A plane that stands upright and faces -Y before it is turned."""
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(turn, 4, "Z") @ Matrix.Rotation(pi / 2, 4, "X")


def ring(center, r, axis="y", n=24):
    x, y, z = center
    spot = {"x": lambda a, b: (x, y + a, z + b), "y": lambda a, b: (x + a, y, z + b), "z": lambda a, b: (x + a, y + b, z)}[axis]
    return [spot(r * cos(tau * i / n), r * sin(tau * i / n)) for i in range(n + 1)]


def handwheel(p, at, r, axis="y", mat="livery"):
    p.tube(ring(at, r, axis), r * .09, mat, 7, caps=False)
    x, y, z = at
    for i in range(5):
        a = tau * i / 5
        end = {"x": (x, y + r * cos(a), z + r * sin(a)), "y": (x + r * cos(a), y, z + r * sin(a)), "z": (x + r * cos(a), y + r * sin(a), z)}[axis]
        p.beam(at, end, r * .13, mat)
    way = Vector({"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[axis])
    p.tube([Vector(at) - way * r * .16, Vector(at) + way * r * .16], r * .2, "brass", 10)


def gauge(p, at, r, out=(0, -1, 0), hand=.6):
    """A brass gauge with a white face and a hand."""
    at, out = Vector(at), Vector(out).normalized()
    side = out.cross(Vector((0, 0, 1))).normalized()
    lathe(p, at, out, [(-.05, r * .6), (-.05, r), (0, r * 1.06), (.02, r * 1.06), (.024, r * .92), (.012, r * .9)], "brass", 24)
    p.tube([at + out * .008, at + out * .012], r * .9, "chalk", 24)
    face = at + out * .015
    for i in range(9):
        a = -.6 + i * .54
        way = side * cos(a) + Vector((0, 0, 1)) * sin(a)
        p.beam(face + way * r * .68, face + way * r * .84, .006, "ink")
    way = side * cos(hand * pi) + Vector((0, 0, 1)) * sin(hand * pi)
    p.beam(face - way * r * .18, face + way * r * .7, .008, "signal_red")


def wheel(p, at, r, axis="x", wide=.05, mat="cast_iron", spokes=6):
    """A small cast-iron wheel with a rim, spokes and a hub."""
    way = Vector({"x": (1, 0, 0), "y": (0, 1, 0)}[axis])
    at = Vector(at)
    lathe(p, at, way, [(-wide / 2, r * .82), (-wide / 2, r), (wide / 2, r), (wide / 2, r * .82), (-wide / 2, r * .82)], mat, 24)
    other = Vector((0, 0, 1)).cross(way)
    for i in range(spokes):
        a = tau * i / spokes
        p.beam(at, at + (other * cos(a) + Vector((0, 0, 1)) * sin(a)) * r * .86, wide * .5, mat)
    p.tube([at - way * wide * .8, at + way * wide * .8], r * .22, mat, 12)


# ---------------------------------------------------------------- the winding house
W, D, EAVES, WALL = 4.25, 2.75, 4.2, .35
FLOOR = .18
PITCH = 2.486 / 4.55
RISE = lambda x: EAVES + .1 + (W - abs(x)) * PITCH
DOOR = (0, 2.3, 0, 2.5)
BLIND = .1
SIDE = [(y, 1.05, 1.0, 2.55) for y in (-1.72, 0, 1.72)]


def winding_house():
    """8.5 m wide and 5.5 m deep, with its ridge along Y and its door toward -Y. The ropes come in through both slopes of the roof."""
    p = Part("winding_house")
    front, back = (lambda u, z, d: (u, -D - d, z)), (lambda u, z, d: (-u, D + d, z))
    right, left = (lambda u, z, d: (W + d, u, z)), (lambda u, z, d: (-W - d, -u, z))
    ends = [(s * 2.75, 1.15, 1.0, 2.5) for s in (-1, 1)]
    brick_wall(p, front, -W, W, RISE, [ends[0], DOOR, ends[1]], WALL, "brick", "lime")
    brick_wall(p, back, -W, W, RISE, [], WALL, "brick", "lime")
    for f in (right, left):
        brick_wall(p, f, -D, D, lambda u: EAVES + .05, SIDE, WALL, "brick", "lime")
    for f, holes, half in ((front, ends, W), (right, SIDE, D), (left, SIDE, D)):
        for c, w, sill, spring in holes:
            brick_arch(p, f, c, spring, w / 2)
            if f is right and c == 0:
                # The steam main comes in here, so the bay is bricked up to carry its collar.
                bay = [(c - w / 2, sill), *arc(c, spring, w / 2), (c + w / 2, sill)]
                prism(p, f, bay, -.25, -BLIND, "brick")
                prism(p, f, bay, -WALL, -.25, "lime")
            else:
                glazed(p, f, c, w, sill, spring)
            flag_sill(p, f, c, w, sill)
    brick_arch(p, front, 0, DOOR[3], DOOR[1] / 2, 3)
    for f, half, posts in ((front, W, (-W + .22, -1.72, 1.72, W - .22)), (back, W, (-W + .22, 0, W - .22)), (right, D, (-D + .2, -.86, .86, D - .2)), (left, D, (-D + .2, -.86, .86, D - .2))):
        # A plinth of blue brick, broken by the door, and pilasters up to a stepped course under the eaves.
        for a, b in ([(-half - .06, -1.27), (1.27, half + .06)] if f is front else [(-half - .06, half + .06)]):
            plate(p, f, a, b, 0, .5, -.02, .06, "brick_dark")
            prism(p, lambda u, z, d, f=f: f(u, z, d), [(a, .5), (b, .5), (b, .56), (a, .56)], -.02, .035, "limestone")
        for u in posts:
            wide = .42 if abs(u) > half - .5 else .3
            plate(p, f, u - wide / 2, u + wide / 2, .56, 3.66, -.02, .075, "brick")
            plate(p, f, u - wide / 2 - .03, u + wide / 2 + .03, 3.6, 3.68, -.02, .1, "voussoir")
        plate(p, f, -half - .08, half + .08, 3.68, 3.84, -.02, .08, "brick")
        count = round(half * 2 / .23)
        for i in range(count):
            u = -half + (i + .5) * 2 * half / count
            plate(p, f, u - .055, u + .055, 3.84, 3.95, -.02, .1, "voussoir")
        plate(p, f, -half - .11, half + .11, 3.95, 4.08, -.02, .13, "brick")
    for f in (front, back):
        # The same course climbs both gables, under the edge of the roof.
        for s in (-1, 1):
            strip(p, f, (s * (W + .05), RISE(W) - .05), (0, RISE(0) - .08), .16, -.02, .13, "brick")
            count = 20
            for i in range(count):
                u = s * W * (i + .5) / count
                strip(p, f, (u, RISE(u) - .3), (u, RISE(u) - .17), .11, -.02, .1, "voussoir")
        # A round louver lets the heat out.
        hub = 5.05
        for i in range(30):
            a, b = [tau * (i + t) / 30 for t in (.06, .94)]
            prism(p, f, [(q * cos(t), hub + q * sin(t)) for q, t in ((.36, a), (.48, a), (.48, b), (.36, b))], -.02, .035, "voussoir")
        prism(p, f, [(.37 * cos(tau * i / 24), hub + .37 * sin(tau * i / 24)) for i in range(24)], -.02, .012, "ink")
        for i in range(7):
            z = hub - .27 + i * .09
            half = sqrt(.355 ** 2 - (z - hub) ** 2)
            p.add([f(-half, z - .035, .045), f(half, z - .035, .045), f(half, z + .035, .015), f(-half, z + .035, .015)], [(0, 1, 2, 3)], "roof_lead")
    # The doorway: an iron transom under a fan of glass, and two boarded leaves that stand open.
    r = DOOR[1] / 2
    curve = arc(0, DOOR[3], r - .02)
    for depth, mat in ((-.16, "sooty_glass"), (-.19, "bright_glass")):
        p.add([front(u, z, depth) for u, z in curve], [tuple(range(len(curve)))], mat)
    for a, b in zip(curve, curve[1:]):
        strip(p, front, a, b, .07, -.24, -.1, GREEN)
    plate(p, front, -r, r, DOOR[3] - .06, DOOR[3] + .06, -.26, -.06, GREEN)
    for i in range(1, 7):
        u = -r + 2 * r * i / 7
        plate(p, front, u - .012, u + .012, DOOR[3], DOOR[3] + sqrt(r * r - u * u), -.2, -.13, GREEN)
    for z in (.36, .72):
        half = sqrt(r * r - z * z)
        plate(p, front, -half, half, DOOR[3] + z - .012, DOOR[3] + z + .012, -.2, -.13, GREEN)
    for s in (-1, 1):
        plate(p, front, s * r - .05, s * r + .05, 0, DOOR[3], -.26, -.06, GREEN)
    plate(p, front, -r - .1, r + .1, .0, FLOOR, -.42, .32, "limestone")
    for s in (-1, 1):
        # The leaf turns on the edge of the wall, 108 degrees from shut.
        a = s * 1.885
        hinge = Vector((s * (r - .02), -D - .02, 0))
        way, out = Vector((-s * cos(a), -abs(sin(a)), 0)), Vector((abs(sin(a)) * s, -cos(a), 0))
        leaf = lambda u, z, d, hinge=hinge, way=way, out=out: tuple(hinge + way * u + out * d + Vector((0, 0, z)))
        for i in range(7):
            u = i * r / 7
            plate(p, leaf, u + .003, u + r / 7 - .003, FLOOR + .03, 2.43, -.02, .02 + .002 * (i % 3), "deck_green")
        for side, base in ((1, .02), (-1, -.055)):
            for z in (.32, 1.28, 2.2):
                plate(p, leaf, .02, r - .02, z, z + .15, base, base + .035, "deck_green")
            for z in (.47, 1.43):
                strip(p, leaf, (.1, z), (r - .1, z + .77), .12, base + .004, base + .03, "deck_green")
            for z in (.395, 2.275):
                plate(p, leaf, -.03, r * .72, z - .025, z + .025, base + side * .02, base + side * .02 + .04, "cast_iron")
        p.tube([leaf(r - .12, 1.12, .08), leaf(r - .12, 1.4, .08)], .014, "brass", 8)
        for z in (1.12, 1.4):
            p.tube([leaf(r - .12, z, .02), leaf(r - .12, z, .08)], .011, "brass", 6)
    p.box((0, 0, FLOOR / 2), (2 * W - .5, 2 * D - .5, FLOOR), "court_flags")
    house_roof(p)
    house_steam(p, right)
    engine(p)
    return p.build()


def house_roof(p):
    """Sheets of lead over boards, with a roll at every joint, a louvered lantern on the ridge, hoods over the ropes and an exhaust."""
    out = D + .28
    for s in (-1, 1):
        slope = lambda u, z, d, s=s: (s * (u * cos(atan) - d * -sin(atan)), z, EAVES + .06 + (4.62 * PITCH) - u * sin(atan) + d * cos(atan))
        long = 4.62 / cos(atan)
        prism(p, slope, [(0, -out), (long, -out), (long, out), (0, out)], 0, .075, "roof_lead")
        prism(p, slope, [(.1, -out + .06), (long - .08, -out + .06), (long - .08, out - .06), (.1, out - .06)], -.05, 0, "harbor_timber")
        for i in range(12):
            y = -out + .03 + i * (2 * out - .06) / 11
            p.tube([slope(0, y, .085), slope(long, y, .085)], .027, "roof_lead", 6)
        for i in range(1, 4):
            for k in range(11):
                y = -out + .03 + (k + .5) * (2 * out - .06) / 11
                u = long * (i + .3 * ((k * 5 + i) % 3 - 1)) / 4
                prism(p, slope, [(u, y - .24), (u + .03, y - .24), (u + .03, y + .24), (u, y + .24)], .07, .086, "roof_lead")
        # Rafter feet under the eave, then the gutter and a pipe down each corner.
        for i in range(9):
            y = -D + .15 + i * (2 * D - .3) / 8
            prism(p, slope, [(long - .55, y - .045), (long - .1, y - .045), (long - .1, y + .045), (long - .55, y + .045)], -.16, -.05, "harbor_timber")
        x, z = s * 4.7, EAVES - .02
        half = [(x + .075 * cos(a), z - .075 * sin(a)) for a in (pi * i / 8 for i in range(9))]
        for grow in (0, .008):
            p.add([(x + (px - x) * (1 + grow * 10), y, z + (pz - z) * (1 + grow * 10)) for y in (-out, out) for px, pz in half], [(i, i + 1, 10 + i, 9 + i) for i in range(8)], "roof_lead", True)
        p.tube(rounded_path([(x, -D + .1, z - .06), (x, -D + .1, z - .2), (s * (W + .13), -D + .1, z - .55), (s * (W + .13), -D + .1, .1), (s * (W + .3), -D + .1, .03)], .09, 4), .045, "roof_lead", 10)
        for h in (.6, 1.9, 3.2):
            p.tube([(s * (W + .13), -D + .1, h), (s * (W + .13), -D + .1, h + .05)], .056, "cast_iron", 10)
        # The rope wears a bright lip in the hood that keeps the rain out.
        hood = Vector((s * 3.2, 0, RISE(3.2) + .02))
        for y in (-.26, .26):
            p.add([hood + Vector(v) for v in ((-s * .5, y, .28), (s * .42, y, -.26), (s * .42, y, .06), (-s * .28, y, .5))], [(0, 1, 2, 3)], "roof_lead")
        for a, b in (((s * .42, -.26, .06), (-s * .28, -.09, .5)), ((s * .42, .09, .06), (-s * .28, .26, .5))):
            p.add([hood + Vector((a[0], a[1], a[2])), hood + Vector((a[0], b[1], a[2])), hood + Vector((b[0], b[1], b[2])), hood + Vector((b[0], a[1], b[2]))], [(0, 1, 2, 3)], "roof_lead")
        for y in (-.09, .09):
            p.beam(hood + Vector((s * .42, y, .08)), hood + Vector((-s * .28, y, .52)), .035, JOINT)
    top = EAVES + .06 + 4.62 * PITCH
    p.tube([(0, -out, top + .06), (0, out, top + .06)], .07, "roof_lead", 8)
    # The lantern on the ridge.
    long, half, foot, high = 1.35, .55, top - .34, top + .62
    for s in (-1, 1):
        for y in (-long, -long / 3, long / 3, long):
            p.box((s * half, y, (foot + high) / 2), (.08, .08, high - foot), "harbor_timber")
        for i in range(7):
            z = foot + .3 + i * .095
            p.add([(s * (half + .05), -long, z), (s * (half + .05), long, z), (s * (half - .04), long, z + .085), (s * (half - .04), -long, z + .085)], [(0, 1, 2, 3)], "roof_lead")
        p.box((s * half, 0, foot + .2), (.07, 2 * long, .2), "roof_lead")
        p.add([(s * (half + .16), -long - .15, high - .03), (s * (half + .16), long + .15, high - .03), (0, long + .15, high + .33), (0, -long - .15, high + .33)], [(0, 1, 2, 3)], "roof_lead")
        p.add([(s * (half + .16), -long - .15, high - .08), (s * (half + .16), long + .15, high - .08), (s * (half + .16), long + .15, high - .03), (s * (half + .16), -long - .15, high - .03)], [(0, 1, 2, 3)], "roof_lead")
        for i in range(5):
            y = -long - .13 + i * (long + .13) / 2
            p.tube([(s * (half + .16), y, high - .015), (0, y, high + .345)], .02, "roof_lead", 5)
        p.add([(-half, s * long, foot), (half, s * long, foot), (half, s * long, high), (0, s * long, high + .3), (-half, s * long, high)], [(0, 1, 2, 3, 4)], "harbor_timber")
    p.tube([(0, -long - .17, high + .35), (0, long + .17, high + .35)], .045, "roof_lead", 8)
    # The exhaust of the engine.
    x, y = 2.1, 1.75
    lathe(p, (x, y, RISE(x) - .2), (0, 0, 1), [(0, .28), (.32, .25), (.42, .17), (.44, .15), (1.75, .145), (1.75, .19), (1.83, .19), (1.83, .13), (1.6, .12)], "cast_iron", 18)
    for z in (.9, 1.3):
        lathe(p, (x, y, RISE(x) - .2 + z), (0, 0, 1), [(0, .145), (0, .165), (.05, .165), (.05, .145)], JOINT, 18)


atan = arctan(PITCH)
MAIN = Vector((5.05, .05, 0))


def flanged(p, at, way, r, bolts=10):
    """A joint of a glazed main: two brass collars and their bolts."""
    at, way = Vector(at), Vector(way).normalized()
    lathe(p, at, way, [(-.075, r), (-.075, r + .07), (-.02, r + .07), (-.02, r + .04), (.02, r + .04), (.02, r + .07), (.075, r + .07), (.075, r)], "collar", 24, smooth=False)
    side = way.orthogonal().normalized()
    for i in range(bolts):
        d = (side * cos(tau * i / bolts) + way.cross(side) * sin(tau * i / bolts)) * (r + .038)
        p.tube([at + d - way * .1, at + d + way * .1], .014, "close_iron", 6, smooth=False)


def house_steam(p, side):
    """The main comes up through the deck beside the house and turns into its wall, past a valve and a gauge."""
    x, y, _ = MAIN
    r, z = .3, 1.75
    lathe(p, (x, y, .1), (0, 0, 1), [(0, .62), (.09, .62), (.12, .56), (.12, r)], "cast_iron", 24)
    for i in range(8):
        a = tau * i / 8
        p.tube([(x + .54 * cos(a), y + .54 * sin(a), .18), (x + .54 * cos(a), y + .54 * sin(a), .24)], .026, "close_iron", 6, smooth=False)
    p.main([(x, y, .1), (x, y, 1.36)], r, "glazed", [(x, y, .46), (x, y, 1.36)])
    bend = [(x - .39 * (1 - cos(a)), y, 1.36 + .39 * sin(a)) for a in (pi / 2 * i / 7 for i in range(8))]
    p.tube([*bend, (W - .6, y, z)], r, "glazed", 20, caps=False)
    flanged(p, (x, y, .46), (0, 0, 1), r)
    flanged(p, (x, y, 1.34), (0, 0, 1), r)
    lathe(p, (W - BLIND, y, z), (1, 0, 0), [(0, .45), (.05, .45), (.09, .39), (.09, r)], "collar", 24)
    # The valve is worked from the deck by the wheel in front.
    lathe(p, (x, y, .78), (0, 0, 1), [(0, r), (.02, r + .05), (.26, r + .05), (.28, r)], "collar", 24)
    lathe(p, (x, y - r + .02, .91), (0, -1, 0), [(0, .15), (.1, .15), (.12, .1), (.26, .07), (.28, .045), (.44, .03)], "brass", 16)
    handwheel(p, (x, y - .7, .91), .24)
    p.tube(rounded_path([(x + r - .02, y, 1.12), (x + r + .14, y, 1.12), (x + r + .14, y, 1.42)], .07, 4), .02, "brass", 8)
    gauge(p, (x + r + .14, y - .03, 1.54), .13, (.25, -1, 0), .7)


def engine(p):
    """The winding engine: a drum that takes in one rope while it pays out the other, its big gear, two steam cylinders, a brake and the driver's stand."""
    z, back = FLOOR + 1.42, .55
    drum, half, r = Vector((0, back, z)), .95, .72
    # A bed of brick and iron.
    p.box((0, .3, FLOOR + .1), (3.3, 3.2, .2), "brick_dark")
    for s in (-1, 1):
        p.box((s * .95, .25, FLOOR + .29), (.26, 3.0, .18), ENGINE)
    lathe(p, drum - Vector((0, half, 0)), (0, 1, 0), [(0, r + .2), (.07, r + .2), (.07, r), (2 * half - .07, r), (2 * half - .07, r + .2), (2 * half, r + .2), (2 * half, .2)], ENGINE, 40)
    turns = 19
    p.tube([(r + .03) * Vector((cos(a), 0, sin(a))) + drum + Vector((0, -half + .13 + (2 * half - .26) * a / (turns * tau), 0)) for a in (tau * i / 22 for i in range(turns * 22 + 1))], .034, "cable", 5)
    # Both ropes come from a guide wheel under the roof.
    for s in (-1, 1):
        guide = Vector((s * 2.75, -.28, 3.62))
        lathe(p, guide - Vector((0, .05, 0)), (0, 1, 0), [(0, .1), (0, .36), (.03, .36), (.05, .3), (.07, .36), (.1, .36), (.1, .1)], ENGINE, 24)
        p.tube([guide - Vector((0, .2, 0)), guide + Vector((0, .2, 0))], .035, "polished", 8)
        for y in (-.15, .15):
            p.beam(guide + Vector((0, y, 0)), guide + Vector((0, y, .62)), .06, ENGINE)
        p.box((guide.x, 0, 4.2), (.14, 2 * D - .5, .22), ENGINE)
        p.tube([(s * 3.2, 0, RISE(3.2) - .1), guide + Vector((s * .3, 0, .06))], .025, "cable", 6)
        p.tube([guide + Vector((-s * .12, 0, -.27)), drum + Vector((s * .52, s * .35 - .25, .55))], .025, "cable", 6)
    # The gear faces the door.
    gear, big = drum - Vector((0, half + .22, 0)), 1.12
    lathe(p, gear - Vector((0, .08, 0)), (0, 1, 0), [(0, big - .17), (0, big), (.16, big), (.16, big - .17), (0, big - .17)], ENGINE, 48)
    for i in range(64):
        a = tau * i / 64
        p.at(*(gear + Vector((cos(a), 0, sin(a))) * big), ry=-a)
        p.box((0, 0, 0), (.1, .15, .055), "cast_iron")
    p.at()
    for i in range(6):
        a = tau * i / 6 + .3
        way, over = Vector((cos(a), 0, sin(a))), Vector((-sin(a), 0, cos(a)))
        path = bezier(gear + way * .15, gear + way * .45 + over * .1, gear + way * .7 - over * .1, gear + way * (big - .12), 6)
        p.tube(path, [.085, .075, .07, .062, .06, .065, .08], ENGINE, 8)
    lathe(p, gear - Vector((0, .16, 0)), (0, 1, 0), [(0, .07), (0, .2), (.05, .23), (.3, .23)], ENGINE, 20)
    p.tube([gear - Vector((0, .22, 0)), drum + Vector((0, half + .4, 0))], .085, "polished", 14)
    lathe(p, gear - Vector((0, .24, 0)), (0, 1, 0), [(0, 0), (0, .06), (.03, .1), (.06, .1)], "brass", 14)
    for y in (gear.y + .2, drum.y + half + .16):
        prism(p, lambda u, w, d, y=y: (u, y + d, w), [(-.75, FLOOR + .38), (.75, FLOOR + .38), (.28, z - .18), (.22, z + .22), (-.22, z + .22), (-.28, z - .18)], -.06, .06, ENGINE)
        p.box((0, y, z + .16), (.36, .17, .2), "brass")
    # A cylinder on each side, lagged in wood and brass, with its rod and crank.
    for s in (-1, 1):
        x, low = s * 1.32, FLOOR + .72
        lathe(p, (x, .75, low), (0, 1, 0), [(0, .06), (0, .26), (.07, .26), (.07, .215), (.86, .215), (.86, .26), (.93, .26), (.93, .06)], ENGINE, 24)
        for y in (.95, 1.2, 1.45):
            lathe(p, (x, y, low), (0, 1, 0), [(0, .215), (0, .226), (.045, .226), (.045, .215)], "brass", 24)
        p.box((x, 1.2, FLOOR + .38), (.34, .7, .36), ENGINE)
        p.box((x, 1.2, low + .27), (.22, .6, .16), ENGINE)
        p.tube([(x, .75, low), (x, -.1, low)], .028, "polished", 10)
        p.box((x, -.1, low), (.1, .2, .16), "brass")
        for w in (-.13, .13):
            p.box((x, .2, low + w), (.12, .95, .04), "polished")
        p.beam((x, -.1, low), (x - s * .06, -.82, low - .02), .07, "polished")
        wheel(p, (x - s * .12, -.92, low), .3, "x", .07, ENGINE, 4)
        p.tube(rounded_path([(x, 1.2, low + .3), (x, 1.2, 1.93), (s * .5 + 1.2, 1.2, 1.93)] if s > 0 else [(x, 1.2, low + .3), (x, 1.2, 2.55), (2.3, 1.2, 2.55), (2.3, .6, 2.55), (2.3, .3, 1.95)], .14, 5), .055, "collar", 10)
    p.tube([(W - .7, .05, 1.75), (2.25, .05, 1.75)], .3, "glazed", 18)
    flanged(p, (W - .72, .05, 1.75), (1, 0, 0), .3)
    p.box((2.35, .15, 1.75), (.66, 1.1, .7), ENGINE)
    # Its covers are bolted on, with a gauge beside the drain.
    for f, wide in ((lambda u, z, d: (2.35 + u, -.4 - d, 1.75 + z), .33), (lambda u, z, d: (2.02 - d, .15 - u, 1.75 + z), .55)):
        for z0, z1 in ((-.35, -.27), (.27, .35)):
            plate(p, f, -wide, wide, z0, z1, 0, .025, ENGINE)
        for s in (-1, 1):
            plate(p, f, s * (wide - .04) - .04, s * (wide - .04) + .04, -.27, .27, 0, .025, ENGINE)
        count = round(wide * 2 / .13)
        for i in range(count):
            for z in (-.31, .31):
                u = -wide + wide * 2 * (i + .5) / count
                p.tube([f(u, z, .02), f(u, z, .045)], .017, "polished", 6, smooth=False)
    gauge(p, (2.35, -.425, 1.82), .12, (0, -1, 0), .55)
    p.tube(rounded_path([(2.2, -.42, 1.56), (2.2, -.48, 1.56), (2.2, -.48, .3)], .04, 4), .016, "brass", 8)
    handwheel(p, (2.2, -.53, 1.3), .06, "y", "livery")
    p.box((2.35, .3, FLOOR + .62), (.3, .5, 1.24), ENGINE)
    p.tube(rounded_path([(-1.32, 1.65, FLOOR + .72), (-1.32, 2.05, FLOOR + .72), (-1.32, 2.05, 3.1), (2.1, 1.75, 3.1), (2.1, 1.75, RISE(2.1))], .18, 5), .1, "cast_iron", 12)
    # The driver stands left of the gear, with levers, the brake and three gauges on a board.
    x, y = -1.75, -1.0
    p.box((x, y, FLOOR + .05), (1.1, .9, .1), "grating")
    for i in range(3):
        a = Vector((x - .28 + i * .2, y + .35, FLOOR + .1))
        tip = a + Vector((0, -.12 - .1 * (i % 2), .98))
        p.beam(a, tip, .035, "polished")
        p.tube([tip, tip + Vector((0, -.02, .16))], .02, "brass", 8)
    p.box((x, y + .35, FLOOR + .16), (.75, .3, .12), ENGINE)
    for s in (-1, 1):
        p.tube([(x + s * .42, y + .55, FLOOR), (x + s * .42, y + .55, 2.2)], .028, "brass", 8)
    p.box((x, y + .54, 1.98), (1.0, .05, .44), "coach_panel")
    for i, hand in enumerate((.35, .62, .8)):
        gauge(p, (x + (i - 1) * .31, y + .5, 2.0), .125, (0, -1, 0), hand)
    # A rail keeps visitors out of the gear.
    for a, b in (((-1.05, -1.62), (1.95, -1.62)), ((1.95, -1.62), (1.95, -.2))):
        for h, thick in ((.55, .016), (1.05, .022)):
            p.tube([(*a, FLOOR + h), (*b, FLOOR + h)], thick, "brass" if h > 1 else "cast_iron", 8)
    for x, y in ((-1.05, -1.62), (.45, -1.62), (1.95, -1.62), (1.95, -.2)):
        lathe(p, (x, y, FLOOR), (0, 0, 1), [(0, .07), (.02, .07), (.03, .026), (1.03, .022), (1.05, .035), (1.08, .035), (1.11, 0)], "cast_iron", 10)
    # Tie rods hold the roof, and a lamp hangs over the drum.
    for y in (-1.3, 1.3):
        p.beam((-W + .2, y, EAVES), (W - .2, y, EAVES), .1, "harbor_timber")
        for s in (-1, 1):
            p.beam((0, y, EAVES + 2.2), (s * (W - .2), y, EAVES), .13, "harbor_timber")
        p.beam((0, y, EAVES), (0, y, EAVES + 2.2), .1, "harbor_timber")
    p.tube([(0, -1.3, EAVES), (0, -1.3, 3.5)], .01, "cast_iron", 5)
    lathe(p, (0, -1.3, 3.2), (0, 0, 1), [(0, .24), (.06, .2), (.2, .06), (.32, .03)], ENGINE, 18)
    p.blob((0, -1.3, 3.2), (.07, .07, .09), "lamp", rings=6, sides=10)
    # Oil cans and a shelf of spares along the back wall.
    p.box((-2.9, D - .52, 1.35), (1.8, .3, .04), "harbor_timber")
    for i, (r0, h, mat) in enumerate(((.07, .2, "brass"), (.09, .16, "zinc"), (.06, .26, "tin_red"), (.08, .18, "brass"), (.07, .22, "zinc"))):
        lathe(p, (-3.6 + i * .33, D - .52, 1.37), (0, 0, 1), [(0, r0), (h * .7, r0), (h, r0 * .3), (h + .06, r0 * .2), (h + .06, 0)], mat, 12)


# ---------------------------------------------------------------- the headframes
def girder(wide, deep, name):
    """1 m of riveted plate girder along +Y, `wide` along X and `deep` along Z, with its middle at the origin."""
    p = Part(name)
    f = lambda u, z, d: (d, u, z)
    for s in (-1, 1):
        p.add(*_box(0, s * (deep / 2 - .012), wide, .024), GREEN)
        p.add(*_box(0, s * (deep / 2 - .03), wide * .62, .012), GREEN)
        for side in (-1, 1):
            p.add(*_box(side * .045, s * (deep / 2 - .065), .012, .085), GREEN)
    p.add(*_box(0, 0, .028, deep - .04), GREEN)
    # A stiffener stands on both sides of the web, and rust starts where it is riveted.
    for side in (-1, 1):
        p.box((side * wide * .24, .5, 0), (wide * .42, .02, deep - .05), GREEN)
        p.box((side * .021, .5, 0), (.012, .11, deep - .2), JOINT)
    for i in range(8):
        y = -.4375 + i * .125
        for s in (-1, 1):
            for x in (-wide * .32, wide * .32):
                rivet(p, (x, y, s * deep / 2), (0, 0, s), "close_lift_joint" if i in (0, 7) else "close_lift_green", .015)
            if i % 2 == 0:
                for side in (-1, 1):
                    rivet(p, (side * .051, y, s * (deep / 2 - .075)), (side, 0, 0), "close_lift_green", .013)
    return p.build()


def _box(x, z, wide, high):
    verts = [(x + a * wide / 2, y, z + b * high / 2) for y in (-.5, .5) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    return verts, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]


def lift_gusset():
    """A plate where the bars of a headframe meet, 56 cm square with cut corners. It faces -Y, and rust runs from its rivets."""
    p = Part("lift_gusset")
    f = lambda u, z, d: (u, -d, z)
    prism(p, f, [(-.28, -.16), (-.16, -.28), (.16, -.28), (.28, -.16), (.28, .16), (.16, .28), (-.16, .28), (-.28, .16)], 0, .018, JOINT)
    for i in range(12):
        a = tau * i / 12
        rivet(p, (.21 * cos(a), -.018, .21 * sin(a)), (0, -1, 0), "close_lift_joint", .017)
    for x, z in ((-.07, -.07), (.07, .07), (-.07, .07), (.07, -.07)):
        rivet(p, (x, -.018, z), (0, -1, 0), "close_lift_joint", .017)
    return p.build()


def lift_shoe():
    """The cast foot of a raking leg on its block of concrete, 1.2 m along X and 1 m along Y. The leg goes up toward -X."""
    p = Part("lift_shoe")
    f = lambda u, z, d: (u, d, z)
    prism(p, f, [(-.6, 0), (.6, 0), (.6, .34), (.44, .5), (-.6, .5)], -.5, .5, "concrete")
    p.box((-.07, 0, .52), (.86, .74, .04), JOINT)
    for s in (-1, 1):
        prism(p, lambda u, z, d, s=s: (u, s * .23 + d, z), [(-.42, .53), (.28, .53), (.2, .78), (-.36, 1.02)], -.018, .018, JOINT)
        for x in (-.4, .28):
            p.tube([(x, s * .31, .53), (x, s * .31, .59)], .04, "cast_iron", 6, smooth=False)
            p.tube([(x, s * .31, .53), (x, s * .31, .66)], .018, "cast_iron", 6)
        for x, z in ((-.28, .62), (-.05, .62), (.14, .62), (-.27, .85), (-.05, .78)):
            rivet(p, (x, s * .25, z), (0, s, 0), "close_lift_joint", .02)
    return p.build()


def sheave():
    """The winding wheel of a headframe, 4.8 m across, in the plane of X and Z. The rope lies in its rim, and has rubbed the groove bright."""
    p = Part("sheave")
    r = 2.4
    lathe(p, (0, 0, 0), (0, 1, 0), [(-.12, r - .19), (-.12, r + .05), (-.085, r + .05), (-.045, r - .045)], GREEN, 64)
    lathe(p, (0, 0, 0), (0, 1, 0), [(.045, r - .045), (.085, r + .05), (.12, r + .05), (.12, r - .19)], GREEN, 64)
    lathe(p, (0, 0, 0), (0, 1, 0), [(-.045, r - .045), (0, r - .06), (.045, r - .045)], "polished", 64)
    lathe(p, (0, 0, 0), (0, 1, 0), [(-.12, r - .19), (.12, r - .19)], GREEN, 64)
    for i in range(8):
        a = tau * i / 8
        way = Vector((cos(a), 0, sin(a)))
        over = Vector((-sin(a), 0, cos(a)))
        corners = [way * d + over * s * w + Vector((0, y, 0)) for d, w in ((.2, .1), (r - .17, .065)) for y in (-.03, .03) for s in (-1, 1)]
        p.add(corners, [(0, 1, 5, 4), (3, 2, 6, 7), (1, 3, 7, 5), (2, 0, 4, 6)], GREEN)
        corners = [way * d + over * s * .014 + Vector((0, y * w, 0)) for d, w in ((.2, .11), (r - .17, .08)) for y in (-1, 1) for s in (-1, 1)]
        p.add(corners, [(0, 1, 5, 4), (3, 2, 6, 7), (1, 3, 7, 5), (2, 0, 4, 6)], GREEN)
        for s in (-1, 1):
            p.tube([way * (r - .3) + Vector((0, s * .03, 0)), way * (r - .3) + Vector((0, s * .05, 0))], .1, JOINT, 12)
        # The halves of the rim are bolted together at two of the spokes.
        if i % 4 == 0:
            for s in (-1, 1):
                p.box(way * (r - .07) + Vector((0, s * .13, 0)), (.24, .03, .24), JOINT)
    lathe(p, (0, 0, 0), (0, 1, 0), [(-.24, .12), (-.24, .22), (-.13, .27), (.13, .27), (.24, .22), (.24, .12)], GREEN, 24)
    p.tube([(0, -.72, 0), (0, .72, 0)], .1, "polished", 16)
    for s in (-1, 1):
        p.box((0, s * .55, -.1), (.52, .24, .2), GREEN)
        lathe(p, (0, s * .55 - .12, 0), (0, 1, 0), [(0, .1), (0, .2), (.24, .2), (.24, .1)], JOINT, 16)
        lathe(p, (0, s * .55, .19), (0, 0, 1), [(0, .035), (.05, .035), (.05, .05), (.12, .05), (.13, 0)], "brass", 10)
    return p.build()


# ---------------------------------------------------------------- what the attendants need
def booth():
    """A boarded booth, 1.5 m square and 2.75 m to the top of its roof. The window toward -Y slides, and stands half open. The door is on the side of +X."""
    p = Part("lift_booth")
    h, half = 2.24, .75
    p.box((0, 0, .04), (1.62, 1.62, .08), "limestone")
    sides = [lambda u, z, d: (u, -half - d, z), lambda u, z, d: (half + d, u, z), lambda u, z, d: (-u, half + d, z), lambda u, z, d: (-half - d, -u, z)]
    for n, f in enumerate(sides):
        for i in range(12):
            u = -half + i * 2 * half / 12
            wide = 2 * half / 12
            open_ = n == 0 and 1 <= i <= 10
            glazed_ = n in (1, 3) and 3 <= i <= 8
            for z0, z1 in ([(.08, .98), (1.92, h)] if open_ else [(.08, 1.12), (1.9, h)] if glazed_ else [(.08, h)]):
                plate(p, f, u + .003, u + wide - .003, z0, z1, -.035, .002 * (i % 3), "deck_green")
        for s in (-1, 1):
            plate(p, f, s * half - .05 + s * .012, s * half + .05 + s * .012, .08, h, -.05, .022, "deck_green")
        plate(p, f, -half - .03, half + .03, .08, .3, 0, .03, "deck_green")
        plate(p, f, -half - .03, half + .03, h - .12, h, 0, .035, "deck_green")
        if n in (2, 3):
            plate(p, f, -half, half, .98, 1.05, 0, .025, "deck_green")
    f = sides[0]
    # The frame of the window with its counter, and two sashes. One has been pushed behind the other.
    for u in (-.625, .625):
        plate(p, f, u - .035, u + .035, .96, 1.94, -.09, .035, "stall_frame")
    plate(p, f, -.66, .66, 1.88, 1.95, -.09, .04, "stall_frame")
    plate(p, f, -.72, .72, .95, .99, -.2, .17, "oak_worn")
    for u in (-.5, .5):
        prism(p, lambda y, z, d, u=u: (u + d, -half - y, z), [(0, .7), (0, .95), (.14, .95)], -.015, .015, "cast_iron")
    for c, depth in ((-.31, -.03), (-.22, -.065)):
        for u in (c - .29, c + .29):
            plate(p, f, u - .02, u + .02, .99, 1.88, depth - .014, depth + .014, "deck_green")
        for z in (1.01, 1.42, 1.86):
            plate(p, f, c - .31, c + .31, z - .02, z + .02, depth - .014, depth + .014, "deck_green")
        plate(p, f, c - .012, c + .012, .99, 1.88, depth - .01, depth + .01, "deck_green")
        plate(p, f, c - .3, c + .3, 1.0, 1.88, depth - .002, depth + .002, "sooty_glass")
    p.tube([f(-.04, 1.42, 0), f(-.04, 1.42, .03)], .018, "brass", 8)
    # The door and the wall across from it have a pane each, so that the attendant sees the cage come.
    for g in (sides[1], sides[3]):
        plate(p, g, -.375, .375, 1.12, 1.9, -.03, -.026, "sooty_glass")
        for u in (-.375, 0, .375):
            plate(p, g, u - .022, u + .022, 1.1, 1.92, -.04, .026, "deck_green")
        for z in (1.12, 1.51, 1.9):
            plate(p, g, -.39, .39, z - .022, z + .022, -.04, .026, "deck_green")
    # The board over the window.
    plate(p, f, -.42, .42, 1.99, 2.19, .03, .055, "ink")
    lettering(p, "LIFT", .17, upright(0, -half - .06, 2.035), "chalk", False)
    # The door, with its handle and hinges.
    d = sides[1]
    for u in (-.42, .42):
        plate(p, d, u - .035, u + .035, .08, 2.08, 0, .035, "stall_frame")
    plate(p, d, -.455, .455, 2.04, 2.11, 0, .035, "stall_frame")
    for z in (.4, 1.0):
        plate(p, d, -.385, .385, z - .055, z + .055, 0, .022, "deck_green")
    for z in (.4, 1.72):
        plate(p, d, -.4, .1, z - .02, z + .02, .02, .03, "cast_iron")
    p.tube([d(.3, 1.02, .02), d(.3, 1.02, .065)], .012, "brass", 8)
    p.blob(d(.3, 1.02, .08), (.03, .03, .03), "brass", rings=6, sides=10)
    # A hipped roof of lead with a finial.
    eave, top = half + .2, h + .5
    corners = [(-eave, -eave, h + .02), (eave, -eave, h + .02), (eave, eave, h + .02), (-eave, eave, h + .02)]
    for i in range(4):
        a, b = corners[i], corners[(i + 1) % 4]
        p.add([a, b, (0, 0, top)], [(0, 1, 2)], "roof_lead")
        p.add([a, b, (b[0], b[1], h - .05), (a[0], a[1], h - .05)], [(0, 1, 2, 3)], "stall_frame")
        p.tube([a, (0, 0, top)], .024, "roof_lead", 6)
        for t in (.33, .67):
            m = Vector(a).lerp(Vector(b), t)
            p.tube([m + Vector((0, 0, .012)), m.lerp(Vector((0, 0, top + .012)), .95 if t == .5 else .62)], .014, "roof_lead", 5)
    p.add([(x, y, h - .04) for x, y, _ in corners], [(0, 1, 2, 3)], "stall_wood")
    lathe(p, (0, 0, top - .03), (0, 0, 1), [(0, .07), (.05, .06), (.08, .03), (.12, .045), (.16, .03), (.21, 0)], "roof_lead", 12)
    # Inside: a shelf with a book, a brass indicator that shows where the cage is, keys on a board, a stool and a lamp.
    p.box((0, .705, 1.16), (1.4, .01, 2.1), "pine_board")
    for s in (-1, 1):
        for y0, y1, z0, z1 in ((-.7, -.4, .1, 2.2), (.4, .7, .1, 2.2), (-.4, .4, .1, 1.1), (-.4, .4, 1.92, 2.2)):
            p.box((s * .705, (y0 + y1) / 2, (z0 + z1) / 2), (.01, y1 - y0, z1 - z0), "pine_board")
    p.box((0, 0, .1), (1.4, 1.4, .03), "harbor_timber")
    p.box((0, -.5, .86), (1.38, .36, .035), "oak_worn")
    p.box((-.15, -.5, .89), (.3, .22, .025), "leather_case")
    p.box((-.15, -.5, .905), (.28, .2, .02), "chalk")
    lathe(p, (.42, .69, 1.52), (0, -1, 0), [(0, .2), (.04, .2), (.05, .18)], "brass", 24)
    p.tube([(.42, .645, 1.52), (.42, .64, 1.52)], .175, "chalk", 24)
    p.beam((.42, .635, 1.52), (.5, .635, 1.64), .014, "ink")
    p.box((-.25, .685, 1.6), (.5, .02, .3), "stall_frame")
    for i in range(8):
        p.box((-.44 + i * .055, .67, 1.62 - .05 * (i % 2)), (.012, .008, .07), "brass")
    lathe(p, (.1, .12, .1), (0, 0, 1), [(0, .03), (.58, .03), (.6, .17), (.64, .17), (.64, 0)], "stall_frame", 14)
    p.tube([(0, 0, 2.2), (0, 0, 2.05)], .008, "cast_iron", 5)
    lathe(p, (0, 0, 1.92), (0, 0, 1), [(0, .13), (.04, .1), (.13, .03)], "cast_iron", 14)
    p.blob((0, 0, 1.92), (.045, .045, .06), "lamp", rings=6, sides=8)
    return p.build()


def signal():
    """A post at the edge of the deck, 2.9 m tall. Two lamps hang out toward +Y for the yard below, and the bell is rung from the side of -Y."""
    p = Part("lift_signal")
    lathe(p, (0, 0, 0), (0, 0, 1), [(0, .14), (.05, .14), (.08, .09), (.3, .075), (.33, .05), (2.75, .042), (2.78, .065), (2.83, .065), (2.9, 0)], "cast_iron", 14)
    p.tube(bezier((0, 0, 2.1), (0, .3, 2.1), (0, .4, 2.4), (0, .62, 2.6), 8), .02, "cast_iron", 6)
    p.tube([(0, 0, 2.62), (0, .72, 2.62)], .024, "cast_iron", 8)
    for x, mat in ((-.17, "signal_red"), (.17, "signal_green")):
        p.tube([(x, .62, 2.62), (x, .62, 2.5)], .014, "cast_iron", 6)
        lathe(p, (x, .62, 2.1), (0, 0, 1), [(0, .06), (.0, .1), (.05, .1), (.05, .085), (.3, .085), (.3, .115), (.33, .11), (.4, .04), (.42, 0)], "cast_iron", 14)
        lathe(p, (x, .69, 2.28), (0, 1, 0), [(0, .095), (.04, .1), (.04, .075), (.075, .05), (.085, 0)], mat, 16)
        p.tube([(x, .72, 2.36), (x, .84, 2.35)], [.1, .115], "cast_iron", 14, caps=False)
    p.box((0, .62, 2.62), (.44, .035, .035), "cast_iron")
    # The bell, its hammer and the pull with a turned grip.
    p.tube(rounded_path([(0, 0, 2.45), (0, -.34, 2.45), (0, -.34, 2.36)], .06, 4), .016, "cast_iron", 6)
    lathe(p, (0, -.34, 2.1), (0, 0, 1), [(0, .135), (.02, .12), (.07, .095), (.16, .08), (.21, .05), (.24, .02), (.27, .02)], "brass", 20)
    p.blob((0, -.34, 2.1), (.028, .028, .035), "cast_iron", rings=6, sides=8)
    p.tube([(0, -.34, 2.08), (0, -.33, 1.42)], .008, "rope", 5)
    lathe(p, (0, -.33, 1.28), (0, 0, 1), [(0, .012), (.02, .024), (.07, .018), (.12, .026), (.15, .01)], "oak_worn", 10)
    plate(p, lambda u, z, d: (u, -.055 - d, z), -.13, .13, 1.45, 1.72, 0, .015, "livery")
    lettering(p, "RING", .085, upright(0, -.073, 1.61), "chalk", False)
    lettering(p, "FOR LIFT", .05, upright(0, -.073, 1.51), "chalk", False)
    return p.build()


def slate():
    """A chalk slate of departures on an easel, 1.35 m tall. It leans back and faces -Y."""
    p = Part("lift_slate")
    lean = Matrix.Translation((0, 0, 0)) @ Matrix.Rotation(-.16, 4, "X")
    f = lambda u, z, d: tuple(lean @ Vector((u, -d, z)))
    for s in (-1, 1):
        plate(p, f, s * .34 - .025, s * .34 + .025, 0, 1.36, -.02, .02, "stall_frame")
    for z in (.28, 1.31):
        plate(p, f, -.34, .34, z - .03, z + .03, -.018, .024, "stall_frame")
    plate(p, f, -.32, .32, .3, 1.29, -.008, .008, "chalk_slate")
    plate(p, f, -.36, .36, .24, .262, .0, .06, "stall_frame")
    p.box(f(.12, .27, .045), (.06, .014, .014), "chalk")
    p.beam((0, .235, 1.28), (0, .62, 0), .035, "stall_frame")
    p.tube([(0, .11, .55), (0, .45, .55)], .006, "cast_iron", 4)
    face = lean @ Matrix.Translation((0, -.011, 0)) @ Matrix.Rotation(pi / 2, 4, "X")
    at = lambda x, z: face @ Matrix.Translation((x, z, 0))
    lettering(p, "DOWN", .12, at(0, 1.13), "chalk", False)
    plate(p, f, -.26, .26, 1.095, 1.1, .009, .011, "chalk")
    for i, (hour, where) in enumerate((("2.10", "YARD"), ("2.40", "YARD"), ("3.10", "GOODS"), ("3.40", "YARD"), ("4.10", "LAST"))):
        z = .98 - i * .135
        lettering(p, hour, .085, at(-.16, z), "chalk", False)
        lettering(p, where, .075, at(.12, z), "chalk", False)
    strip(p, f, (-.27, 1.005), (.26, 1.015), .008, .009, .011, "chalk")
    return p.build()


def lamp_post():
    """A cast-iron lamp post with a lantern of six panes, 4.3 m tall."""
    p = Part("lift_lamp")
    lathe(p, (0, 0, 0), (0, 0, 1), [(0, .24), (.08, .24), (.1, .2), (.3, .18), (.36, .12), (.42, .14), (.48, .1), (.95, .085), (1.0, .11), (1.06, .08), (3.05, .05), (3.1, .08), (3.15, .05), (3.35, .045), (3.42, .09), (3.46, .05)], "cast_iron", 16)
    for i in range(8):
        a = tau * i / 8
        p.beam((.098 * cos(a), .098 * sin(a), .48), (.084 * cos(a), .084 * sin(a), .95), .018, "cast_iron")
    p.tube([(-.42, 0, 3.0), (.42, 0, 3.0)], .018, "cast_iron", 8)
    for s in (-1, 1):
        p.blob((s * .43, 0, 3.0), (.032, .032, .032), "cast_iron", rings=6, sides=8)
        p.tube(bezier((s * .04, 0, 3.4), (s * .2, 0, 3.42), (s * .22, 0, 3.5), (s * .15, 0, 3.52), 6), .013, "cast_iron", 6)
    low, high, z0, z1 = .13, .235, 3.5, 3.98
    hexagon = lambda r, z: [Vector((r * cos(tau * i / 6), r * sin(tau * i / 6), z)) for i in range(7)]
    a, b, c = hexagon(low, z0), hexagon(high, z1), hexagon(.29, z1 + .02)
    for i in range(6):
        p.add([a[i], a[i + 1], b[i + 1], b[i]], [(0, 1, 2, 3)], "lamp_glass")
        p.beam(a[i], b[i], .022, "cast_iron")
        for ends in (a, b):
            p.beam(ends[i], ends[i + 1], .024, "cast_iron")
        p.add([c[i], c[i + 1], Vector((0, 0, z1 + .2))], [(0, 1, 2)], "cast_iron")
    lathe(p, (0, 0, z1 + .16), (0, 0, 1), [(0, .09), (.07, .075), (.09, .1), (.11, .1), (.16, .03), (.22, .03), (.24, 0)], "cast_iron", 12)
    p.tube([(0, 0, z0 - .03), (0, 0, z0)], low + .02, "cast_iron", 6)
    p.tube([(0, 0, z0), (0, 0, z0 + .18)], .02, "brass", 8)
    p.blob((0, 0, z0 + .25), (.035, .035, .075), "lamp", rings=6, sides=8)
    return p.build()


def court_bench():
    """A slatted bench between two cast-iron ends, 1.7 m along X. Its back is at y = 0, and it faces -Y."""
    p = Joinery("lift_bench")
    seat = [(-.12, .43), (-.2, .425), (-.28, .425), (-.36, .43), (-.44, .44), (-.515, .435)]
    for i, (y, z) in enumerate(seat):
        p.box((0, y, z), (1.7, .066, .028), "crate_dark" if i % 3 else "crate_pine")
    for i, (y, z) in enumerate(((-.075, .54), (-.057, .63), (-.038, .72), (-.018, .81))):
        p.at(0, y, z, rx=.2)
        p.box((0, 0, 0), (1.7, .026, .072), "crate_dark" if i % 2 else "crate_pine")
    p.at()
    for x in (-.72, 0, .72):
        s = Vector((x, 0, 0))
        curve = lambda *pts: [s + Vector((0, y, z)) for y, z in pts]
        thick = .02 if x else .015
        p.tube(rounded_path(curve((.02, .86), (-.09, .42), (-.52, .41)), .07, 5), thick, "cast_iron", 7)
        p.tube(bezier(*curve((-.11, .42), (-.02, .28), (-.1, .16), (.05, .015)), 8), thick, "cast_iron", 7)
        p.tube(bezier(*curve((-.5, .41), (-.36, .28), (-.5, .16), (-.56, .015)), 8), thick, "cast_iron", 7)
        p.tube(curve((-.07, .2), (-.45, .2)), .011, "cast_iron", 6)
        for y in (.05, -.56):
            p.box((x, y, .012), (.06, .09, .024), "cast_iron")
        if not x:
            continue
        # The arm rolls over in front.
        p.tube(bezier(*curve((-.035, .66), (-.2, .72), (-.4, .69), (-.5, .64)), 8), .02, "cast_iron", 7)
        p.tube([s + Vector((0, -.5 + .05 * sin(t), .59 + .05 * cos(t))) for t in (tau * i / 12 for i in range(11))], .015, "cast_iron", 6)
        p.tube(bezier(*curve((-.5, .54), (-.42, .5), (-.44, .46), (-.5, .42)), 6), .015, "cast_iron", 6)
        for y, r in ((-.2, .07), (-.34, .055)):
            p.tube([s + Vector((0, y + r * cos(t), .56 + r * sin(t))) for t in (tau * i / 14 for i in range(15))], .01, "cast_iron", 5, caps=False)
    return p.build()


# ---------------------------------------------------------------- planting
def leaf(p, at, way, side, long, wide, mat):
    """One narrow leaf, folded a little along its middle."""
    way, side = Vector(way).normalized(), Vector(side)
    side = (side - way * side.dot(way)).normalized()
    up = way.cross(side)
    middle = at + way * long * .45
    p.add([at, middle + side * wide + up * wide * .25, at + way * long, middle - side * wide + up * wide * .25], [(0, 1, 2), (0, 2, 3)], mat, False)


def lavender(p, rng, x, y, z, r):
    """A tuft of lavender: gray leaves low down, and thin stems that end in small purple ears."""
    for i in range(44):
        a, out = rng.uniform(0, tau), rng.uniform(0, 1)
        foot = Vector((x + cos(a) * r * .5 * out, y + sin(a) * r * .5 * out, z))
        way, side = Vector((cos(a) * out * .75, sin(a) * out * .75, 1)).normalized(), (-sin(a), cos(a), 0)
        if i % 5 < 3:
            leaf(p, foot, way, side, rng.uniform(.15, .26), .011, "rosemary_leaf" if rng.random() < .3 else "olive_leaf_pale")
            continue
        long = rng.uniform(.3, .46)
        leaf(p, foot, way, side, long, .004, "olive_leaf_pale")
        # An ear is five petals, set around its stem.
        for k in range(5):
            b = a + k * 2.4
            leaf(p, foot + way * long * (.72 + .055 * k), way + Vector((cos(b), sin(b), 0)) * .4, (-sin(b), cos(b), 0), .045, .012, "petal_violet")


def planter():
    """A tub of cast concrete, 1.5 m square and 74 cm high, planted with rosemary and lavender around an olive."""
    p = Part("lift_planter")
    rng = random.Random(4)
    half, h, thick = .75, .74, .1
    for s in (-1, 1):
        for swap in (False, True):
            side = (lambda u, z, d, s=s: (u, s * (half - d), z)) if swap else (lambda u, z, d, s=s: (s * (half - d), u, z))
            long = half if swap else half - thick
            prism(p, side, [(-long, .06), (long, .06), (long, h - .03), (long - .02, h), (-long + .02, h), (-long, h - .03)], .0, thick, "concrete")
            plate(p, side, -long + .06, long - .06, 0, .06, .05, thick, "concrete_dark")
    p.box((0, 0, h - .09), (1.34, 1.34, .06), "soil")
    for _ in range(12):
        x, y = rng.uniform(-.6, .6), rng.uniform(-.6, .6)
        p.blob((x, y, h - .06), (rng.uniform(.03, .06), rng.uniform(.03, .06), .025), "soil", rings=3, sides=5)
    # Rosemary stands upright in the corners and hangs over the rim.
    for x, y, r in ((-.48, -.44, .2), (.5, .42, .22), (-.42, .5, .17)):
        for _ in range(22):
            a, lean = rng.uniform(0, tau), rng.uniform(.05, .75)
            foot = Vector((x + rng.gauss(0, r * .4), y + rng.gauss(0, r * .4), h - .06))
            way = Vector((cos(a) * lean, sin(a) * lean, 1)).normalized()
            stem = way * rng.uniform(.2, .42) - Vector((0, 0, lean * .12))
            leaf(p, foot, stem, (-sin(a), cos(a), 0), stem.length, .005, "trunk")
            for k in range(9):
                b = k * 2.4 + a
                out = Vector((cos(b), sin(b), 1.1))
                leaf(p, foot + stem * (.15 + .8 * k / 9), out, (-sin(b), cos(b), 0), .07 - .003 * k, .008, "olive_leaf_pale" if rng.random() < .16 else "rosemary_leaf")
    for x, y, turn in ((.32, -.5, 0), (-.54, .08, 1.5), (.56, -.12, 1.6)):
        for k in (-1, 0, 1):
            lavender(p, rng, x + cos(turn) * k * .27, y + sin(turn) * k * .27, h - .07, .17)
    return p.build()


def olive():
    """A young olive, pruned open, 2.4 m tall. Its leaves are gray green above and pale below."""
    p = Part("lift_olive")
    rng = random.Random(5)
    fork = Vector((.05, .02, .62))
    p.tube(bezier((0, 0, -.05), (.07, .02, .2), (-.05, .05, .4), fork, 5), [.085, .068, .057, .054, .056, .062], "trunk", 8)
    limbs = []
    for i in range(5):
        a = tau * i / 5 + rng.uniform(-.3, .3)
        reach = rng.uniform(.42, .72)
        end = Vector((cos(a) * reach, sin(a) * reach, rng.uniform(1.4, 1.95)))
        path = bezier(fork, fork + Vector((cos(a) * .1, sin(a) * .1, .35)), end * .75 + Vector((0, 0, .15)), end, 7)
        p.tube(path[::2] + path[-1:], [.042, .034, .025, .016, .013], "trunk", 5)
        limbs.append(path)
    for path in limbs:
        for k in range(19):
            foot = path[3 + k % 5]
            d = Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(.3, .8))).normalized()
            twig = d * rng.uniform(.27, .58) - Vector((0, 0, .04))
            side = d.orthogonal().normalized()
            over = d.cross(side)
            leaf(p, foot, twig, side, twig.length, .007, "trunk")
            for n in range(18):
                a = n * 2.4 + rng.uniform(-.4, .4)
                way = side * cos(a) + over * sin(a) + d * .7 + Vector((0, 0, .15))
                leaf(p, foot + twig * (n + rng.random()) / 18, way, d.cross(way), rng.uniform(.085, .13), rng.uniform(.012, .016), "olive_leaf_pale" if rng.random() < .36 else "olive_leaf")
    return p.build()


# ---------------------------------------------------------------- goods for the theater's trades
def packing_case(w, d, h, words, seed, braced=True):
    """A case of pine boards on battens, with its lid nailed on and its contents stenciled on two sides. Its foot is at z = 0."""
    p = Joinery(f"lift_case_{seed}")
    rng = random.Random(seed)
    f0, f1 = (lambda u, z, e: (u, -d / 2 - e, z)), (lambda u, z, e: (-u, d / 2 + e, z))
    f2, f3 = (lambda u, z, e: (w / 2 + e, u, z)), (lambda u, z, e: (-w / 2 - e, -u, z))
    p.box((0, 0, h / 2), (w - .05, d - .05, h - .05), "crate_dark")
    for n, (f, half) in enumerate(((f0, w / 2), (f1, w / 2), (f2, d / 2), (f3, d / 2))):
        rows = max(3, round(h / .15))
        for i in range(rows):
            z0, z1 = h * i / rows + .003, h * (i + 1) / rows - .003
            plate(p, f, -half + .002, half - .002, z0, z1, -.03, rng.uniform(-.003, .003), "crate_dark" if rng.random() < .3 else "crate_pine")
        band = min(.1, h * .13)
        for z in (band / 2, h - band / 2):
            plate(p, f, -half, half, z - band / 2, z + band / 2, 0, .022, "crate_pine")
        for s in (-1, 1):
            plate(p, f, s * (half - band / 2) - band / 2, s * (half - band / 2) + band / 2, band, h - band, 0, .021, "crate_pine")
        if braced and n % 2 == (1 if words else 0) or braced and n > 1:
            strip(p, f, (-half + band, band + .02), (half - band, h - band - .02), band * .9, 0, .018, "crate_pine")
        for u in (-half + band / 2, half - band / 2):
            for z in (band / 2, h * .36, h * .64, h - band / 2):
                for k in (-1, 1):
                    at = Vector(f(u + k * band * .22, z, .022))
                    p.tube([at, at + (Vector(f(u, z, 1)) - Vector(f(u, z, 0))) * .003], .006, "close_iron", 6)
    boards = max(3, round(d / .16))
    for i in range(boards):
        y0, y1 = -d / 2 + d * i / boards, -d / 2 + d * (i + 1) / boards
        p.box((rng.uniform(-.004, .004), (y0 + y1) / 2, h + .012 + rng.uniform(0, .003)), (w + .03, y1 - y0 - .006, .024), "crate_dark" if rng.random() < .25 else "crate_pine")
        for s in (-1, 1):
            p.tube([(s * (w / 2 - .04), (y0 + y1) / 2, h + .026), (s * (w / 2 - .04), (y0 + y1) / 2, h + .031)], .006, "close_iron", 6)
    size = min(h * .2, (w - .24) / max([len(word) for word in words] + [1]) * 1.12)
    for k, word in enumerate(words):
        z = h / 2 + (len(words) / 2 - k - .5) * size * 1.35 - size * .35
        lettering(p, word, size, upright(0, -d / 2 - .0055, z))
        lettering(p, word, size, upright(0, d / 2 + .0055, z, pi))
    # Rope handles at both ends.
    for s in (-1, 1):
        if h > .5:
            p.tube(bezier((s * (w / 2 + .025), -.14, h * .74), (s * (w / 2 + .09), -.1, h * .6), (s * (w / 2 + .09), .1, h * .6), (s * (w / 2 + .025), .14, h * .74), 8), .013, "rope", 6)
    return p.build()


def slatted(fruit):
    """An open crate of slats, 66 by 46 cm and 34 cm high, with lemons for the company or nothing in it."""
    p = Joinery("lift_slatted")
    rng = random.Random(3)
    w, d, h = .66, .46, .34
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((sx * (w / 2 - .025), sy * (d / 2 - .025), h / 2), (.045, .045, h), "crate_dark")
        for i in range(3):
            p.box((sx * (w / 2 + .003), 0, .06 + i * .11), (.014, d, .082), "crate_pine")
            p.box((0, sx * (d / 2 + .003), .06 + i * .11), (w, .014, .082), "crate_pine" if i != 1 else "crate_dark")
    for i in range(4):
        p.box((0, -d / 2 + .06 + i * .113, .025), (w - .02, .095, .014), "crate_dark")
    if fruit:
        p.box((0, 0, h - .13), (w - .06, d - .06, .02), "paper_wrap")
        for i in range(7):
            for k in range(5):
                x, y = -.255 + i * .085 + rng.uniform(-.01, .01), -.165 + k * .083 + rng.uniform(-.01, .01)
                z = h - .055 + .05 * cos(x * 3.6) * cos(y * 4) + rng.uniform(-.01, .01)
                p.at(x, y, z, rz=rng.uniform(0, tau), ry=rng.uniform(-.5, .5))
                p.blob((0, 0, 0), (.054, .041, .041), "citrus_lemon", rings=7, sides=9)
        p.at()
    return p.build()


def battens():
    """Sawn battens for the next set, 2.4 m along Y, bundled with two turns of rope."""
    p = Joinery("lift_battens")
    rng = random.Random(6)
    for x in (-.7, .7):
        p.box((0, x, .035), (.62, .08, .07), "harbor_timber")
    for row, count in enumerate((7, 7, 6, 5)):
        for i in range(count):
            x = (i - (count - 1) / 2) * .083 + rng.uniform(-.004, .004)
            long = 2.4 + rng.uniform(-.12, .06)
            p.at(x, rng.uniform(-.07, .07), .11 + row * .076, rz=rng.uniform(-.008, .008))
            p.box((0, 0, 0), (.075, long, .068), rng.choice(["crate_pine", "crate_pine", "crate_dark"]))
    p.at()
    for y in (-.66, .72):
        for k in (-.014, .014):
            p.tube(rounded_path([(-.3, y + k, .06), (-.31, y + k, .24), (-.23, y - k, .385), (.23, y + k, .385), (.31, y + k, .24), (.3, y + k, .06), (-.3, y + k, .06)], .035, 3), .013, "rope", 6)
        p.tube([(.05, y, .4), (.16, y + .1, .42), (.3, y + .16, .3)], .011, "rope", 5)
    return p.build()


def canvas_roll():
    """A painted drop rolled on its pole, 2.7 m along X, tied in three places. A corner of the painting shows."""
    p = Part("lift_canvas")
    rng = random.Random(8)
    path = [(-1.25 + 2.5 * i / 26, .012 * sin(i * 1.3), .19 + .006 * sin(i * .9)) for i in range(27)]
    p.tube(path, [.178 + rng.uniform(-.008, .008) for _ in path], "linen", 20)
    for s in (-1, 1):
        for r, mat in ((.165, "teal_cloth"), (.146, "linen"), (.12, "coral"), (.1, "linen"), (.075, "teal_cloth")):
            p.tube([(s * 1.25, 0, .19), (s * (1.252 + (.17 - r) * .12), 0, .19)], r, mat, 18)
        p.tube([(s * 1.2, 0, .19), (s * 1.42, 0, .19)], .034, "stall_wood", 10)
    for x in (-.85, .05, .9):
        for k in (-.016, .016):
            p.tube([(x + k, .188 * cos(a), .19 + .188 * sin(a)) for a in (tau * i / 18 for i in range(19))], .011, "rope", 5, caps=False)
        p.tube(bezier((x, -.12, .335), (x + .06, -.2, .33), (x + .1, -.26, .16), (x + .08, -.3, .02), 6), .009, "rope", 5)
    # The loose edge along the roll shows what is painted inside.
    rows = [(.186 * cos(a), .19 + .186 * sin(a)) for a in (1.9, 2.3, 2.7, 3.1)] + [(-.24, .1), (-.29, .025)]
    verts = [(-1.18 + 1.0 * i / 8, y, z + .004) for y, z in rows for i in range(9)]
    p.add(verts, [(j * 9 + i, j * 9 + i + 1, j * 9 + i + 10, j * 9 + i + 9) for j in range(5) for i in range(8)], "teal_cloth", True)
    return p.build()


def coil(loose):
    """Hemp rope as it comes from the walk, coiled 1 m across. The end lies loose on the floor, or is tucked in."""
    p = Part(f"lift_coil_{int(loose)}")
    rng = random.Random(4)
    path, turns, steps = [], 26, 22
    for i in range(turns * steps):
        n, a = i // steps, tau * i / steps
        t = i / steps
        layer, ring_ = divmod(t, 6)
        r = .5 - ring_ * .034 if layer % 2 < 1 else .5 - (6 - ring_) * .034
        wob = .008 * sin(a * 2 + n) + .006 * sin(a * 3 + n * 2.1)
        path.append((cos(a) * (r + wob), sin(a) * (r - wob), .02 + layer * .036 + .004 * sin(a + n * 1.7)))
    if loose:
        path = [(.95, -.62, .018), (.82, -.5, .018), (.7, -.52, .018), (.6, -.36, .018), (.53, -.16, .018)] + path
    p.tube(path, .0195, "rope", 5)
    # Three ties of yarn lie tight around the rope they hold.
    rope = [Vector(at) for at in path[5 if loose else 0:]]
    for a in (.6, 2.7, 4.8):
        way = Vector((cos(a), sin(a), 0))
        held = [Vector((at.dot(way), at.z)) for at in rope if at.dot(way) > 0 and abs(at.x * way.y - at.y * way.x) < .08]
        tie = []
        for i in range(17):
            out = Vector((cos(tau * i / 16), sin(tau * i / 16)))
            far = max(held, key=out.dot) + out * .025
            tie.append(way * far.x + Vector((0, 0, max(far.y, .006))))
        p.tube(tie, .006, "rope", 5, caps=False)
    return p.build()


def paint_tins():
    """Three tins of scene paint and a brush that lies across one."""
    p = Part("lift_tins")
    for x, y, r, h, mat in ((0, 0, .13, .27, "tin_blue"), (.3, -.06, .115, .22, "tin_gold"), (.1, .3, .13, .27, "tin_red")):
        lathe(p, (x, y, 0), (0, 0, 1), [(0, r), (.01, r + .006), (.02, r), (h - .02, r), (h - .01, r + .006), (h, r), (h, r - .016), (h - .05, r - .018)], "zinc", 22)
        lathe(p, (x, y, 0), (0, 0, 1), [(h * .28, r + .002), (h * .72, r + .002)], "chalk", 22)
        lathe(p, (x, y, 0), (0, 0, 1), [(h * .28, r + .003), (h * .36, r + .003)], mat, 22)
        p.tube([(x, y, h - .045), (x, y, h - .035)], r - .015, mat, 20)
        # Paint has run over the rim.
        for a, long in ((1.2, .11), (1.5, .17), (1.75, .07), (4.4, .12)):
            at = Vector((x + (r + .003) * cos(a), y + (r + .003) * sin(a), h))
            p.tube([at, at - Vector((0, 0, long * .8)), at - Vector((0, 0, long))], [.014, .009, .012], mat, 6)
        p.tube([(x + (r + .008) * cos(t), y + .03, h - .03 - (r + .02) * sin(t) * .8) for t in (pi * i / 10 for i in range(11))], .004, "zinc", 5)
    p.at(.3, -.06, .235, rz=.5)
    p.tube([(-.17, 0, 0), (.02, 0, 0), (.09, 0, 0)], [.009, .013, .011], "oak_worn", 8)
    p.box((.12, 0, 0), (.06, .07, .022), "zinc")
    p.box((.18, 0, 0), (.08, .064, .018), "tin_gold")
    p.at()
    return p.build()


def sack_truck():
    """A porter's truck that stands on its nose, 1.32 m tall. It faces -Y, and its wheels are behind."""
    p = Part("lift_truck")
    lean = Matrix.Rotation(-.14, 4, "X")
    at = lambda x, y, z: lean @ Vector((x, y, z + .03))
    for s in (-1, 1):
        p.tube([at(s * .2, 0, 0), at(s * .2, 0, .95), at(s * .23, .05, 1.15), at(s * .245, .16, 1.28)], [.021, .021, .02, .019], "stall_frame", 8)
        p.tube([at(s * .245, .15, 1.27), at(s * .25, .24, 1.31)], .023, "oak_worn", 8)
        p.box(at(s * .2, -.018, .5), (.05, .006, .95), "cast_iron")
        wheel(p, (s * .27, .16, .115), .115, "x", .05)
        p.beam(at(s * .2, .02, .3), (s * .21, .16, .115), .03, "cast_iron")
    p.tube([(-.3, .16, .115), (.3, .16, .115)], .013, "cast_iron", 8)
    for z in (.16, .42, .68, .92):
        p.tube([at(-.2, 0, z), at(0, .035, z), at(.2, 0, z)], .015, "stall_frame", 7)
    p.box((0, -.11, .02), (.44, .24, .016), "cast_iron")
    return p.build()


def platform_cart():
    """A flat cart for scenery, 1.75 m along X and 88 cm wide, with its deck at 37 cm and a pushing rail at the end of +X."""
    p = Joinery("lift_cart")
    rng = random.Random(2)
    for i in range(6):
        y = -.44 + (i + .5) * .88 / 6
        p.box((rng.uniform(-.008, .008), y, .35), (1.75, .88 / 6 - .008, .04), rng.choice(["crate_dark", "crate_pine", "crate_dark"]))
    for y in (-.36, .36):
        p.box((0, y, .295), (1.66, .06, .08), "stall_frame")
    for x in (-.8, 0, .8):
        p.box((x, 0, .29), (.07, .84, .07), "stall_frame")
    for x in (-.88, .88):
        p.box((x, 0, .34), (.012, .88, .07), "cast_iron")
    for x in (-.58, .58):
        for y in (-.33, .33):
            wheel(p, (x, y * 1.13, .13), .13, "y", .045)
            for s in (-1, 1):
                p.beam((x + s * .06, y * 1.13 - .035, .27), (x, y * 1.13 - .035, .13), .022, "cast_iron")
        p.tube([(x, -.41, .13), (x, .41, .13)], .014, "cast_iron", 8)
    # The rail bends back a little, and the hands have rubbed its top.
    p.tube(rounded_path([(.84, -.38, .33), (.9, -.38, .95), (1.0, -.34, 1.08), (1.0, .34, 1.08), (.9, .38, .95), (.84, .38, .33)], .1, 5), .019, "cast_iron", 9)
    p.tube([(1.0, -.26, 1.08), (1.0, .26, 1.08)], .022, "oak_worn", 9)
    for z, x in ((.55, .861), (.8, .886)):
        p.tube([(x, -.38, z), (x, .38, z)], .012, "cast_iron", 7)
    for y in (-.19, 0, .19):
        p.tube([(.861, y, .37), (.886, y, .8)], .009, "cast_iron", 6)
    return p.build()


def platform_scale():
    """A scale for goods: a platform 80 by 60 cm at 20 cm, and a pillar with a brass beam. The beam is read from -Y."""
    p = Part("lift_scale")
    p.box((0, 0, .09), (.86, .66, .1), "cast_iron")
    p.box((0, 0, .175), (.8, .6, .035), "tread")
    for x in (-.34, .34):
        for y in (-.36, .36):
            wheel(p, (x, y, .06), .06, "y", .035, spokes=4)
    lathe(p, (-.5, 0, .05), (0, 0, 1), [(0, .1), (.1, .1), (.16, .055), (1.05, .045), (1.1, .07), (1.16, .07)], ENGINE, 14)
    p.box((-.5, 0, .1), (.2, .3, .1), ENGINE)
    p.box((-.5, 0, 1.23), (.62, .05, .05), ENGINE)
    for x in (-.79, -.21):
        p.box((x, 0, 1.31), (.035, .05, .16), ENGINE)
    p.box((-.5, 0, 1.35), (.66, .012, .045), "brass")
    for i in range(20):
        p.box((-.77 + i * .028, -.0085, 1.362 if i % 5 else 1.357), (.003, .003, .015 if i % 5 else .026), "ink")
    p.box((-.42, 0, 1.35), (.045, .045, .075), "brass")
    p.tube([(-.42, -.02, 1.31), (-.42, -.05, 1.31)], .01, "brass", 6)
    p.tube([(-.84, 0, 1.35), (-.84, 0, 1.08)], .006, "cast_iron", 5)
    for z in (1.0, 1.035, 1.07):
        lathe(p, (-.84, 0, z), (0, 0, 1), [(0, .055), (.028, .055), (.028, 0)], "cast_iron", 14)
    return p.build()


def luggage():
    """Two leather cases and a hat box, set down by someone who waits."""
    p = Part("lift_luggage")
    for x, y, w, d, h, turn in ((0, 0, .62, .2, .44, .1), (.12, .32, .5, .17, .36, -.25)):
        p.at(x, y, 0, rz=turn)
        p.box((0, 0, h / 2 + .01), (w, d, h), "leather_case")
        for s in (-1, 1):
            p.box((s * w * .3, 0, h / 2 + .01), (.035, d + .012, h + .012), "glove")
            p.box((s * w * .3, -d / 2 - .01, h * .72), (.045, .01, .035), "brass")
            for y0 in (-1, 1):
                for z in (.03, h - .01):
                    p.blob((s * w / 2, y0 * d / 2, z), (.03, .03, .03), "glove", rings=5, sides=8)
        p.tube(bezier((-.08, 0, h + .01), (-.07, 0, h + .07), (.07, 0, h + .07), (.08, 0, h + .01), 8), .011, "glove", 7)
    p.at(-.5, .22, 0)
    lathe(p, (0, 0, 0), (0, 0, 1), [(0, .17), (.2, .17), (.2, .18), (.26, .18), (.27, 0)], "cream", 24)
    lathe(p, (0, 0, 0), (0, 0, 1), [(.09, .172), (.12, .172)], "teal_cloth", 24)
    p.at()
    return p.build()


def kerbstone():
    """A stone of a kerb, 1 m along X. It is 24 cm wide, its worn edge toward -Y, and its top is at z = 0."""
    p = Part("lift_kerb")
    f = lambda u, z, d: (d, u, z)
    prism(p, f, [(-.12, -.3), (.12, -.3), (.12, 0), (-.075, 0), (-.103, -.012), (-.12, -.04)], -.494, .494, "kerb_stone")
    return p.build()


def shop_gable():
    """The end wall of the puppet makers' row, as a skin of brick 14 cm thick over the wall behind it: 6.6 m along X from the back wall to the lane, and 3.68 m high. It faces -Y."""
    p = Part("lift_gable")
    f = lambda u, z, d: (u, .14 - .14 - d, z)
    holes = [(2.2, 1.15, 1.05, 2.45), (4.75, 1.15, 1.05, 2.45)]
    brick_wall(p, f, 0, 6.6, lambda u: 3.68, holes, .14, "brick", "brick")
    for c, w, sill, spring in holes:
        brick_arch(p, f, c, spring, w / 2)
        glazed(p, f, c, w, sill, spring, -.09)
        flag_sill(p, f, c, w, sill)
    for u in (.2, 3.475, 6.4):
        plate(p, f, u - .17, u + .17, .5, 3.2, -.02, .06, "brick")
    plate(p, f, -.02, 6.62, 0, .5, -.02, .07, "brick_dark")
    plate(p, f, 0, 6.6, 3.2, 3.32, -.02, .07, "brick")
    for i in range(29):
        u = .115 + i * .2275
        plate(p, f, u - .055, u + .055, 3.32, 3.43, -.02, .09, "voussoir")
    plate(p, f, 0, 6.6, 3.43, 3.6, -.02, .12, "brick")
    # Rain from the roof runs down between the windows, and the gas for the lamp comes up beside it.
    lathe(p, (.66, -.16, 3.26), (0, 0, 1), [(0, .05), (.12, .13), (.3, .13), (.3, .11)], "roof_lead", 12)
    p.tube(rounded_path([(.66, -.16, 3.3), (.66, -.16, .12), (.66, -.36, .05)], .08, 4), .05, "roof_lead", 12)
    for z in (.7, 1.9, 2.9):
        p.tube([(.66, -.16, z), (.66, -.16, z + .06)], .062, "cast_iron", 12)
        p.box((.66, -.08, z + .03), (.17, .09, .05), "cast_iron")
    p.tube(rounded_path([(3.95, -.045, .5), (3.95, -.045, 3.08), (1.15, -.045, 3.08), (1.15, -.045, 2.75)], .06, 4), .013, "collar", 7)
    p.box((3.95, -.08, .92), (.3, .16, .42), "cast_iron")
    p.box((3.95, -.165, .92), (.24, .012, .35), ENGINE)
    # The lamp hangs on a bracket.
    p.tube(rounded_path([(1.15, -.06, 2.72), (1.15, -.75, 2.72), (1.15, -.75, 2.6)], .08, 4), .018, "cast_iron", 8)
    p.tube(bezier((1.15, -.06, 2.35), (1.15, -.25, 2.36), (1.15, -.4, 2.5), (1.15, -.5, 2.7), 8), .012, "cast_iron", 6)
    square = lambda r, z: [Vector((1.15 + r * a, -.75 + r * b, z)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1))]
    a, b, c = square(.075, 2.12), square(.125, 2.42), square(.16, 2.43)
    for i in range(4):
        p.add([a[i], a[i + 1], b[i + 1], b[i]], [(0, 1, 2, 3)], "lamp_glass")
        p.beam(a[i], b[i], .016, "cast_iron")
        p.beam(a[i], a[i + 1], .018, "cast_iron")
        p.add([c[i], c[i + 1], Vector((1.15, -.75, 2.58))], [(0, 1, 2)], "cast_iron")
    p.blob((1.15, -.75, 2.26), (.03, .03, .06), "lamp", rings=6, sides=8)
    return p.build()


def workbench():
    """A bench where iron for the puppets is filed, 1.9 m along X and 62 cm deep, with a vise at its left end. It faces -Y."""
    p = Joinery("lift_workbench")
    for i in range(4):
        p.box((0, -.23 + i * .155, .85), (1.9, .15, .06), "oak_worn" if i < 2 else "crate_dark")
    for x in (-.85, .85):
        for y in (-.24, .24):
            p.box((x, y, .41), (.09, .09, .82), "deck_green")
        p.box((x, 0, .16), (.07, .48, .08), "deck_green")
    for y in (-.24, .24):
        p.box((0, y, .77), (1.7, .05, .1), "deck_green")
    p.box((0, 0, .21), (1.7, .5, .035), "crate_dark")
    p.box((.45, 0, .36), (.55, .4, .26), "crate_dark")
    p.box((-.35, 0, .32), (.42, .32, .18), "zinc")
    # The vise.
    x, y = -.68, -.2
    lathe(p, (x, y, .88), (0, 0, 1), [(0, .1), (.03, .1), (.05, .06), (.1, .06)], "cast_iron", 14)
    p.box((x, y + .02, 1.03), (.13, .16, .13), "cast_iron")
    p.box((x, y - .13, 1.03), (.13, .06, .14), "cast_iron")
    for k in (-.05, -.095):
        p.box((x, y + k, 1.1), (.17, .025, .045), "polished")
    p.tube([(x, y - .05, 1.0), (x, y - .3, 1.0)], .017, "polished", 8)
    p.tube([(x - .13, y - .28, 1.03), (x + .13, y - .28, .97)], .009, "polished", 6)
    # Files, a hammer, pliers and a tin of screws.
    for i, (px, turn, long) in enumerate(((-.25, .3, .3), (-.12, .15, .26), (.02, -.1, .32))):
        p.at(px, -.02, .888, rz=turn)
        p.box((0, 0, 0), (.022, long, .008), "polished")
        p.tube([(0, -long / 2, .004), (0, -long / 2 - .1, .004)], [.009, .013], "oak_worn", 7)
    p.at(.35, -.05, .895, rz=1.2)
    p.tube([(0, 0, 0), (0, .3, 0)], .013, "oak_worn", 7)
    p.box((0, .31, 0), (.11, .032, .032), "cast_iron")
    p.at()
    lathe(p, (.68, .05, .88), (0, 0, 1), [(0, .05), (.09, .05), (.09, .042), (.05, .04), (.05, 0)], "zinc", 14)
    for i in range(3):
        p.tube([(.68, .05, .92), (.66 + .03 * i, .06 + .02 * i, 1.08)], .005, "oak_worn", 5)
    return p.build()


MODELS = {
    "first-deck-winding-house": winding_house,
    "first-deck-rake": partial(girder, .4, .5, "rake"), "first-deck-post": partial(girder, .3, .3, "post"),
    "first-deck-lift-gusset": lift_gusset, "first-deck-shoe": lift_shoe, "first-deck-sheave": sheave,
    "first-deck-booth": booth, "first-deck-signal": signal, "first-deck-slate": slate, "first-deck-lamp-post": lamp_post, "first-deck-bench": court_bench,
    "first-deck-planter": planter, "first-deck-olive": olive,
    "first-deck-case-theater": partial(packing_case, 1.3, .95, .98, ["THEATER", "PROPS"], 1), "first-deck-case-canvas": partial(packing_case, .92, .72, .7, ["CANVAS", "KEEP DRY"], 2, False),
    "first-deck-case-paint": partial(packing_case, .82, .78, .76, ["PAINT", "THIS SIDE UP"], 3), "first-deck-case-long": partial(packing_case, 1.6, .62, .6, ["COSTUMES"], 4), "first-deck-case-plain": partial(packing_case, .78, .74, .72, [], 5),
    "first-deck-lemons": partial(slatted, True), "first-deck-slatted": partial(slatted, False),
    "first-deck-coil": partial(coil, False), "first-deck-coil-loose": partial(coil, True), "first-deck-battens": battens, "first-deck-canvas": canvas_roll, "first-deck-tins": paint_tins, "first-deck-sack-truck": sack_truck, "first-deck-cart": platform_cart, "first-deck-scale": platform_scale,
    "first-deck-luggage": luggage, "first-deck-kerb": kerbstone, "first-deck-shop-gable": shop_gable, "first-deck-workbench": workbench,
}
