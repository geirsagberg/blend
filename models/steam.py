"""Fittings for the steam network. Local X follows the main, Y points at the wall."""

import math
import random

from kit import rounded_path
from mathutils import Matrix, Vector


def flange(part, a, b, radius, pipe=None, front=(1, 0, 0), seat=None):
    """Two brass rings from `a` to `b`, with bolts through both. `radius` is where the bolts sit. The surface `flange` in `game/look/paint.ts` ages each copy.
    `pipe` is the radius of an upright pipe. Rust runs down it from the lower ring, on the side that `front` turns to. Bolts lower than `seat` would be inside what the flange rests on."""
    a, b, front = Vector(a), Vector(b), Vector(front)
    axis = (b - a).normalized()
    rng = random.Random(f"{part.name} {tuple(a)}")
    seed = rng.randrange(64)
    k = 1 if radius > 0.4 else 0.5
    upright = abs(axis.z) > 0.9
    low = Matrix.Rotation(rng.uniform(-0.9, 0.9), 3, "Z") @ front if upright else Vector((0, 0, -1))
    low = (low - axis * low.dot(axis)).normalized()
    side = axis.cross(low)
    out = lambda t: low * math.cos(t) + side * math.sin(t)

    part.tube([a, b], radius - 0.05 * k, "steel", 24, caps=False)
    count = min(18, 2 * round(math.pi * radius / (0.3 * k)))
    # Across a ring: from the pipe out to the rim, over it, and in towards the gap. The shader knows the shares. A `.glb` counts V from the top, so it is turned here.
    face, rim, thick, worn = radius - 0.125 * k, radius + 0.045 * k, 0.045 * k, 0.01 * k
    profile = [(face, 0, 0), (rim - worn, 0, 0.4), (rim, worn, 0.5), (rim, thick - worn, 0.7), (rim - worn, thick, 0.8), (face, thick, 1)]
    for end, sign in ((a, 1), (b, -1)):
        for strip in zip(profile, profile[1:]):
            turns = [math.tau * (j / 24 - 0.5) for j in range(25)]
            verts = [end + axis * sign * x + out(t) * r for r, x, _ in strip for t in turns]
            uvs = [(t / math.tau * count, 1 - (seed + 0.02 + 0.96 * s)) for _, _, s in strip for t in turns]
            part.add(verts, [(j, j + 1, j + 26, j + 25)[::sign] for j in range(24)], "flange", True, uvs)

    def rod(start, end, r, sides, uv, turn=0.0, cap=True):
        ring = [(low * math.cos(t) + side * math.sin(t)) * r for t in (turn + math.tau * j / sides for j in range(sides))]
        faces = [(j, (j + 1) % sides, sides + (j + 1) % sides, sides + j) for j in range(sides)]
        faces += [tuple(range(sides, 2 * sides))] * cap
        out_way = 1 if (end - start).dot(axis) > 0 else -1
        part.add([p + d for p in (start, end) for d in ring], [face[::out_way] for face in faces], "close_flange", False, [uv] * 2 * sides)

    for i in range(-count // 2, count // 2):
        d = out(math.tau * (i + 0.5) / count) * (radius - 0.008 * k)
        if seat is not None and (a + d).z < seat:
            continue
        uv = (100.5 + i, 0.5 - seed)
        head, nut, stud = 0.026 * k, 0.03 * k, rng.uniform(0.042, 0.06) * k
        rod(a + d, a + d - axis * head, 0.036 * k, 6, uv, rng.uniform(0, 1))
        rod(b + d, b + d + axis * nut, 0.036 * k, 6, uv, rng.uniform(0, 1))
        rod(b + d + axis * nut, b + d + axis * stud, 0.02 * k, 5, uv)
        rod(a + d + axis * thick, b + d - axis * thick, 0.02 * k, 4, uv, cap=False)

    if not upright and seat is None:
        # Lime and rust have grown into a drop where the water leaves the ring.
        for end, sign in ((a, 1), (b, -1)):
            at = end + axis * sign * thick / 2 + low * (rim - 0.004)
            grown = [at + (axis * math.cos(t) + side * math.sin(t)) * 0.016 * k for t in (math.tau * j / 5 for j in range(5))]
            part.add([*grown, at + low * rng.uniform(0.03, 0.1) * k], [((j + 1) % 5, j, 5) for j in range(5)], "close_flange", True, [(200, 0.5 - seed)] * 6)
    if upright and pipe:
        foot = a if a.z < b.z else b
        rust_run(part, [foot + out(math.tau * j * (1 if pipe > 0.3 else 2) / 40) * (pipe + 0.004 * k) for j in range(-2, 3)], rng.uniform(0.45, 0.65) * (1 if pipe > 0.3 else 0.8), low)


def rust_run(part, top, long, out):
    """Rust that water has carried down from the points along `top`, `long` meters far, on a surface that faces `out`. It is the run in the second row and column of `KIND` 11 in `game/look/surface.ts`."""
    n = len(top)
    cell = lambda share: 0.2502 + 0.2496 * share
    uvs = [(cell(j / (n - 1)), 1 - cell(v)) for v in (1, 0) for j in range(n)]
    turn = 1 if (Vector(top[-1]) - Vector(top[0])).cross(Vector((0, 0, 1))).dot(Vector(out)) < 0 else -1
    part.add([Vector(p) - Vector((0, 0, z)) for z in (0, long) for p in top], [(j, j + 1, j + n + 1, j + n)[::turn] for j in range(n - 1)], "mark", True, uvs)


def sleeve(part, a, b, radius, mat="steel"):
    """Two half shells of plate over a crack, riveted along their edges. The pipe lies along X."""
    a, b = Vector(a), Vector(b)
    part.tube([a, b], radius + 0.025, mat, 28, smooth=False)
    count = max(3, round((b - a).length / 0.13))
    for s in (-1, 1):
        part.box((a + b) / 2 + Vector((0, s * (radius + 0.06), 0)), ((b - a).length, 0.12, 0.07), mat)
        for k in range(count):
            at = a.lerp(b, (k + 0.5) / count) + Vector((0, s * (radius + 0.075), 0))
            part.tube([at - Vector((0, 0, 0.06)), at + Vector((0, 0, 0.06))], 0.022, mat, 6)


def saddle(part, at, along, out, main, pipe, across=0.0):
    """A bolted saddle where a branch leaves a main: a curved plate, two bands around the main that hold it, and a collar for the branch.
    `at` is in the middle of the main, which runs `along`, and the branch goes `out`. `main` and `pipe` are their radii, and the branch passes `across` meters beside the middle."""
    at, along, out = Vector(at), Vector(along), Vector(out)
    side = along.cross(out)
    lift, long, collar = 0.03, pipe * 2, pipe * 1.25
    on = lambda t, s, up: at + (out * math.cos(t) + side * math.sin(t)) * (main + up) + along * s
    low, high = (math.asin(max(-0.98, min(0.98, (across + s * pipe * 1.5) / main))) + s * 0.1 for s in (-1, 1))
    turns = [low + (high - low) * i / 10 for i in range(11)]
    rows = [[on(t, s, up) for t in turns] for s, up in ((-long, -0.01), (-long, lift), (long, lift), (long, -0.01))]
    for a, b in zip(rows, rows[1:]):
        part.add([*a, *b], [(i + 11, i + 12, i + 1, i) for i in range(10)], "collar", True)
    for t, turn in ((low, 1), (high, -1)):
        part.add([on(t, s, up) for s, up in ((-long, -0.01), (-long, lift), (long, lift), (long, -0.01))], [(0, 1, 2, 3)[::turn]], "collar")
    for s in (-0.74 * long, 0.74 * long):
        part.tube([at + along * (s - 0.028), at + along * (s + 0.028)], main + 0.018, "iron", 32, smooth=False)
        for t in (low + 0.045 / main, high - 0.045 / main):
            part.tube([on(t, s, lift), on(t, s, lift + 0.03)], 0.028, "close_steel", 6, smooth=False)
            part.tube([on(t, s, lift + 0.03), on(t, s, lift + 0.05)], 0.014, "close_steel", 6, smooth=False)
    # The collar follows the branch out of the plate, with a rounded seam where the two were cast together.
    reach = lambda c, r: math.sqrt(max(0, r * r - c * c))
    path = lambda s: at + side * across + out * s
    part.tube([path(reach(abs(across) + collar, main) - 0.03), path(reach(max(0, abs(across) - collar), main + lift) + 0.045)], collar, "collar", 24)
    seam = [math.tau * i / 24 for i in range(25)]
    part.tube([at + side * (across + collar * math.cos(t)) + along * collar * math.sin(t) + out * reach(across + collar * math.cos(t), main + lift) for t in seam], 0.018, "collar", 6, caps=False)


def gland(part, at, out, r):
    """The stuffing box where a spindle `r` thick leaves a valve: a neck, a flange with two studs, and a nut that squeezes the packing. `at` is on the valve's axis side of the neck."""
    at, out = Vector(at), Vector(out)
    side = out.orthogonal().normalized()
    part.tube([at, at + out * 0.07], r * 2, "brass", 16)
    part.tube([at + out * 0.07, at + out * 0.09], r * 2.6, "collar", 16, smooth=False)
    for s in (-1, 1):
        part.tube([at + side * s * r * 2.15 + out * 0.06, at + side * s * r * 2.15 + out * 0.115], 0.011, "close_steel", 6, smooth=False)
    part.tube([at + out * 0.09, at + out * 0.13], r * 1.6, "brass", 6, smooth=False)


def dial(part, at, r, out=(0, -1, 0), hand=2, back=0.05):
    """A gauge that looks along `out`: a brass bezel `r` wide around a domed glass. `at` is where the bezel begins to stand out, and the case reaches `back` behind it.
    `hand` picks a face from `textures/dial.avif`: 0 is at rest, 1 to 4 climb towards the red, and 5 shows where a cage is."""
    at, out = Vector(at), Vector(out).normalized()
    up = (Vector((0, 0, 1)) - out * out.z).normalized()
    side = up.cross(out)
    sides = 24 if r > 0.11 else 16
    turns = [math.tau * j / sides for j in range(sides)]

    def turned(profile, mat, uvs=None):
        verts = [at + out * d * r + (side * math.cos(t) + up * math.sin(t)) * k * r for d, k in profile for t in turns]
        faces = [(i + j, i + (j + 1) % sides, i + sides + (j + 1) % sides, i + sides + j) for i in range(0, (len(profile) - 1) * sides, sides) for j in range(sides)]
        part.add(verts, faces, mat, True, uvs)

    # Each edge of the bezel is a strip of its own, so that it stays crisp.
    bezel = [(-back / r, 0.93), (0, 0.93), (0, 1), (0.13, 1), (0.18, 0.95), (0.18, 0.9), (0.09, 0.86)]
    for strip in zip(bezel, bezel[1:]):
        turned(strip, "brass")
    glass = [(0.09, 0.87), (0.125, 0.6), (0.145, 0.3), (0.15, 0)]
    cell = lambda k, t: ((hand % 3 + 0.5 + 0.48 * k / 0.87 * math.cos(t)) / 3, (1.5 - hand // 3 + 0.48 * k / 0.87 * math.sin(t)) / 2)
    turned(glass, "dial", [cell(k, t) for _, k in glass for t in turns])


def stop(part, y, z):
    """The body of a stop valve on a pipe along Y, with its handwheel above."""
    part.tube([(0, y - 0.14, z), (0, y, z), (0, y + 0.17, z)], [0.14, 0.23, 0.14], "brass", 12)
    part.tube([(0, y, z), (0, y, z + 0.45)], 0.047, "steel", 8)
    part.tube([(0, y, z + 0.16), (0, y, z + 0.28)], [0.16, 0.09], "brass", 10)
    part.tube([(0.27 * math.cos(i * math.tau / 16), y + 0.27 * math.sin(i * math.tau / 16), z + 0.42) for i in range(17)], 0.032, "livery", 5, caps=False)
    for i in range(3):
        a = math.pi * i / 3
        part.beam(*[(s * 0.27 * math.cos(a), y + s * 0.27 * math.sin(a), z + 0.42) for s in (-1, 1)], 0.035, "livery")


def valve(part, radius, wall):
    """An isolating valve on a takeoff, with a dial on the supply side."""
    z = radius + 0.43
    saddle(part, (0, 0, 0), (1, 0, 0), (0, 0, 1), radius, 0.13)
    part.tube(rounded_path([(0, 0, radius - 0.1), (0, 0, z), (0, wall, z)], 0.25, 5), 0.13, "steel", 12)
    for y in (0.35, 0.86, wall - 0.12):
        part.tube([(0, y, z), (0, y + 0.08, z)], 0.19, "brass", 12, smooth=False)
    part.box((0, wall, z), (0.62, 0.09, 0.62), "steel")
    stop(part, 0.6, z)
    part.tube([(-0.38, 0, radius - 0.05), (-0.38, 0, z)], 0.034, "brass", 8)
    part.tube([(-0.38, 0.045, z), (-0.38, 0.04, z)], 0.16, "brass", 24)
    dial(part, (-0.38, -0.06, z), 0.175, hand=3, back=0.1)


def bellows(part, r):
    part.tube([(i * 0.055, 0, 0) for i in range(11)], [r + (0.07 if i % 2 else 0.008) for i in range(11)], "steel", 24, caps=False, smooth=False)
    for x in (-0.04, 0.55):
        part.tube([(x, 0, 0), (x + 0.04, 0, 0)], r + 0.08, "brass", 24, smooth=False)
