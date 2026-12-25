"""Saltcourt's structures at true scale: decks, piers, viaducts, mains, girders, facades, fans, trains and stalls.

Most parts add to a Mesh you pass in. Facades face -Y. A floor is 3.2 m, a door 2.1 m and a railing 1.1 m.
"""

import math
from functools import lru_cache

import numpy as np
from mesh import TAU, Mesh, Track, arch_outline, catmull, place, rect_outline, unit, vec

FLOOR, DOOR, RAILING = 3.2, 2.1, 1.1


# ------------------------------------------------------------------ edges and ways


def railing(m, points, height=RAILING, mat="rail_steel", post=1.6, bars="wire", foot=0.0):
    """Posts, a hand rail and infill along a path. `bars` is wire, upright or plain."""
    t = Track(points)
    n = max(1, round(t.length / post))
    top = t.offset(up=height, step=2)
    m.tube(top, 0.028, mat, 8)
    for i in range(n + 1):
        p = t.at(t.length * i / n)
        m.box(p + vec(0, 0, (height - foot) / 2 + foot), (0.05, 0.05, height - foot), mat, 0.006)
        m.box(p + vec(0, 0, foot + 0.01), (0.14, 0.14, 0.02), mat)
    if bars == "wire":
        for z in np.linspace(0.18, height - 0.18, 5):
            m.tube(t.offset(up=z, step=2), 0.009, mat, 5)
    elif bars == "upright":
        m.tube(t.offset(up=0.12, step=2), 0.016, mat, 6)
        m.tube(t.offset(up=height - 0.12, step=2), 0.016, mat, 6)
        k = int(t.length / 0.125)
        c = np.array([t.at(t.length * i / k) for i in range(k + 1)]) + vec(0, 0, height / 2)
        m.boxes(c, (0.014, 0.014, height - 0.24), mat)
    else:
        m.tube(t.offset(up=height * 0.55, step=2), 0.02, mat, 6)


def parapet(m, points, height=0.9, width=0.35, mat="concrete", cap="coping"):
    """A low concrete wall with a coping that throws the rain off."""
    m.sweep(points, [(-width / 2, 0), (width / 2, 0), (width / 2, height - 0.12), (-width / 2, height - 0.12)], mat)
    w = width / 2 + 0.05
    t = Track(points)
    # The coping is laid in lengths, with an open joint between them.
    n = max(1, round(t.length / 1.8))
    for i in range(n):
        a, b = t.at(t.length * i / n + 0.006), t.at(t.length * (i + 1) / n - 0.006)
        m.sweep([a, b], [(-w, height - 0.12), (-w + 0.03, height - 0.15), (w - 0.03, height - 0.15), (w, height - 0.12), (w, height - 0.03), (w - 0.03, height), (-w + 0.03, height), (-w, height - 0.03)], cap)


def stair(m, x, y, z, rise, width=1.6, mat="concrete", rail="rail_steel", tread=0.28, sides=(-1, 1)):
    """A flight that climbs towards +Y from (x, y, z). Returns its length."""
    n = max(1, round(rise / 0.17))
    h = rise / n
    m.boxes([(x, y + tread * (i + 0.5), z + h * (i + 1) - 0.05) for i in range(n)], (width, tread + 0.03, 0.1), mat, 0.012)
    for s in (-1, 1):
        sx = x + s * (width / 2 - 0.04)
        m.beam((sx, y, z + 0.02), (sx, y + tread * n, z + rise - 0.13), 0.08, 0.3, mat)
        if s in sides:
            railing(m, [(sx, y + 0.1, z + 0.1), (sx, y + tread * n, z + rise)], mat=rail, bars="plain")
    return tread * n


def door(m, x, z=0.0, y=0.0, w=1.0, mat="door", lamp=True, frame="frame"):
    """A 2.1 m door set in a wall that faces -Y."""
    m.slab(x - w / 2, x + w / 2, y - 0.02, y + 0.03, z, z + DOOR, mat, 0.006)
    for s in (-1, 1):
        m.slab(x + s * (w / 2 + 0.05) - 0.05, x + s * (w / 2 + 0.05) + 0.05, y - 0.06, y + 0.03, z, z + DOOR + 0.1, frame, 0.006)
    m.slab(x - w / 2 - 0.1, x + w / 2 + 0.1, y - 0.06, y + 0.03, z + DOOR, z + DOOR + 0.1, frame, 0.006)
    m.slab(x - w / 2 + 0.2, x + w / 2 - 0.2, y - 0.035, y, z + 1.2, z + 1.85, "window")
    m.rod((x + w / 2 - 0.12, y - 0.07, z + 0.9), (x + w / 2 - 0.12, y - 0.07, z + 1.2), 0.014, "brass")
    m.slab(x - w / 2 - 0.15, x + w / 2 + 0.15, y - 0.3, y + 0.05, z - 0.12, z + 0.0, "coping", 0.01)
    if lamp:
        wall_lamp(m, (x, y, z + DOOR + 0.45))


def wall_lamp(m, p, out=0.35):
    x, y, z = p
    m.tube(catmull([(x, y, z - 0.05), (x, y - out * 0.6, z + 0.12), (x, y - out, z)], 5), 0.014, "steel_dark", 6)
    m.lathe([(0.02, z + 0.02), (0.05, z - 0.01), (0.17, z - 0.09), (0.165, z - 0.1)], "steel_dark", 14, (x, y - out, 0))
    m.ball((x, y - out, z - 0.1), 0.055, "lamp", 10, 6)


def street_lamp(m, x, y, z=0.0, h=4.2, arms=1, rz=0.0):
    keep = m.matrix
    m.matrix = m.matrix @ np.array(place(x, y, z, rz=rz))
    m.lathe([(0.13, 0), (0.13, 0.08), (0.09, 0.14), (0.075, 0.9), (0.05, 0.98), (0.04, h - 0.4), (0.03, h)], "steel_dark", 12)
    for s in (1, -1)[:arms]:
        m.tube(catmull([(0, 0, h - 0.3), (s * 0.35, 0, h + 0.1), (s * 0.8, 0, h)], 6), 0.02, "steel_dark", 6)
        m.lathe([(0.02, h), (0.07, h - 0.03), (0.21, h - 0.13), (0.2, h - 0.15)], "steel_dark", 16, (s * 0.8, 0, 0))
        m.ball((s * 0.8, 0, h - 0.15), 0.08, "lamp", 12, 8)
    m.matrix = keep


# ------------------------------------------------------------------ holding things up


def pier(m, x, y, top, bottom, w=2.4, d=2.4, head=1.8, mat="pier", lift=3.6, flare=1.0):
    """A cast concrete pier with a haunched head, day joints and a footing."""
    b = min(w, d) * 0.12
    def ring(z, k, kd=None):
        a, c = w / 2 * k, d / 2 * (kd or k)
        return [(x - a + b, y - c, z), (x + a - b, y - c, z), (x + a, y - c + b, z), (x + a, y + c - b, z), (x + a - b, y + c, z), (x - a + b, y + c, z), (x - a, y + c - b, z), (x - a, y - c + b, z)]
    zs = [(bottom, 1.35), (bottom + 1.2, 1.35), (bottom + 1.25, 1.12)]
    z = top - head
    joints = []
    while z > bottom + 2.5:
        joints.append(z)
        z -= lift
    for z in joints[::-1]:
        k = 1 + 0.1 * (top - head - z) / max(1, top - head - bottom)
        zs += [(z - 0.03, k), (z - 0.015, k - 0.02), (z + 0.015, k - 0.02), (z + 0.03, k)] if z < top - head else [(z, 1.0)]
    for i in range(1, 6):
        t = i / 5
        zs.append((top - head + head * 0.8 * t, 1 + 0.55 * flare * t * t))
    zs.append((top, 1 + 0.55 * flare))
    rings = np.array([ring(z, k) for z, k in zs])
    n = len(zs)
    i, j = np.meshgrid(np.arange(n - 1), np.arange(8), indexing="ij")
    a, c = (i * 8 + j).ravel(), (i * 8 + (j + 1) % 8).ravel()
    m.add(rings, np.stack([a, c, c + 8, a + 8], 1), mat).add(rings[-1], [tuple(range(8))], mat)


def arch_wall(m, x0, x1, spring, crown, top, y0, y1, mat, steps=20, ring="arch_ring", rise=None):
    """The wall over an arch, with its soffit. The arch faces -Y and springs at `spring`."""
    xs = np.linspace(-1, 1, steps + 1)
    arch = spring + (crown - spring) * np.sqrt(np.maximum(0, 1 - xs**2)) if rise is None else spring + (crown - spring) * (1 - xs**2)
    x = (x0 + x1) / 2 + xs * (x1 - x0) / 2
    front = lambda y, z: np.stack([x, np.full_like(x, y), z], 1)
    n = steps + 1
    j = np.arange(steps)
    quad = np.stack([j, j + 1, j + 1 + n, j + n], 1)
    m.add(np.concatenate([front(y0, arch), front(y0, np.full_like(x, top))]), quad, mat)
    m.add(np.concatenate([front(y1, arch), front(y1, np.full_like(x, top))]), quad[:, ::-1], mat)
    m.add(np.concatenate([front(y0, arch), front(y1, arch)]), quad[:, ::-1], mat, smooth=True)
    if ring:
        c = np.array([(x0 + x1) / 2, spring])
        d = np.stack([x - c[0], arch - c[1] + 1e-3], 1)
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        out = np.stack([x + d[:, 0] * 0.5, np.full_like(x, y0 - 0.08), np.minimum(arch + d[:, 1] * 0.5, top)], 1)
        inner = front(y0 - 0.08, arch)
        for i in range(steps):
            q = [inner[i], inner[i + 1], out[i + 1], out[i]]
            m.add(q, [(0, 1, 2, 3)], ring)
        m.add(np.concatenate([inner, front(y0, arch)]), quad[:, ::-1], ring)
        back = out.copy()
        back[:, 1] = y0
        m.add(np.concatenate([out, back]), quad, ring)


def lattice(m, a, b, depth=1.6, width=1.2, panels=None, mat="steel_dark", chord=0.18, web=0.1, rivets=False, brace=True):
    """A riveted lattice girder with four chords. `a` and `b` are the middle of its underside."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    length = np.linalg.norm(b - a)
    d = (b - a) / length
    r = unit(np.cross(d, (0, 0, 1)))
    u = np.cross(r, d)
    n = panels or max(2, round(length / depth / 1.1))
    at = lambda t, side, up: a + d * length * t + r * side * width / 2 + u * up
    lo, hi = chord / 2, depth - chord / 2
    for s in (-1, 1):
        for z in (lo, hi):
            # Each chord is an angle: an upright leg and a flat one.
            m.beam(at(0, s, z), at(1, s, z), 0.03, chord, mat, up=u)
            f = z + (chord / 2 if z == hi else -chord / 2)
            m.beam(at(0, s, f) - r * s * chord * 0.35, at(1, s, f) - r * s * chord * 0.35, chord * 0.9, 0.03, mat, up=u)
        for i in range(n + 1):
            m.beam(at(i / n, s, lo), at(i / n, s, hi), web, web * 0.6, mat, up=d)
            g = chord * 2.3
            for z, k in ((lo, 1), (hi, -1)):
                c = at(i / n, s, z + k * chord * 0.35) + r * s * 0.024
                m.box(c, (0.02, g, g * 0.85), mat, 0.004, rot=np.stack([r, d, u], 1))
                if rivets:
                    q = [c + d * dx + u * dz + r * s * 0.012 for dx in np.linspace(-g * 0.4, g * 0.4, 4) for dz in np.linspace(-g * 0.32, g * 0.32, 3)]
                    for p in q:
                        m.ball(p, 0.016, mat, 6, 4)
        for i in range(n):
            k = i % 2
            m.beam(at(i / n, s, lo if k else hi), at((i + 1) / n, s, hi if k else lo), web * 0.9, web * 0.5, mat, up=r)
    if brace:
        for i in range(n + 1):
            for z in (lo, hi):
                m.beam(at(i / n, -1, z), at(i / n, 1, z), web * 0.8, web * 0.6, mat, up=u)
        for i in range(n):
            s = 1 if i % 2 else -1
            m.beam(at(i / n, -s, hi), at((i + 1) / n, s, hi), web * 0.6, web * 0.4, mat, up=u)
            m.beam(at(i / n, -s, lo), at((i + 1) / n, s, lo), web * 0.6, web * 0.4, mat, up=u)
    return at


# ------------------------------------------------------------------ viaducts and trains

GAUGE = 1.45


def track_bed(m, t, s0, s1, z=0.0, step=1.0, ties=True):
    """Two rails and their sleepers. z is the rail head."""
    for x in (-GAUGE / 2, GAUGE / 2):
        m.sweep(t.offset(x, z - 0.08, step, s0, s1), [(-0.07, -0.08), (0.07, -0.08), (0.02, -0.05), (0.035, 0.08), (-0.035, 0.08), (-0.02, -0.05)], "rail_head")
    if ties:
        for s in np.arange(s0, s1, 0.7):
            h = t.heading(s)
            m.box(t.side(s, 0, z - 0.22), (2.4, 0.24, 0.14), "sleeper", 0.015, rz=math.atan2(-h[0], h[1]))


def viaduct(m, track, supports, ground, kind="arch", width=5.6, depth=1.3, rise=None, mat="viaduct", rail=True, lamps=None, step=1.5, leg=(2.6, 2.2)):
    """A railway deck along a Track. The path gives the rail head. `supports` lists distances, `ground` gives the foot of each pier.

    `kind` is arch for concrete arches, steel for an open steel arch, beam for a plain girder.
    """
    s0, s1 = supports[0], supports[-1]
    w, top = width / 2, -0.35
    # The deck: a slab with upstands, over an edge beam.
    m.sweep(track.offset(0, 0, step, s0, s1), [(-w, top - 0.35), (w, top - 0.35), (w, top + 0.45), (w - 0.22, top + 0.45), (w - 0.22, top), (-w + 0.22, top), (-w + 0.22, top + 0.45), (-w, top + 0.45)], mat)
    track_bed(m, track, s0, s1, step=step)
    if rail:
        for s in (-1, 1):
            railing(m, track.offset(s * (w - 0.11), top + 0.45, step, s0, s1), height=0.95, bars="wire", post=2.0)
    under = top - 0.35
    for a, b in zip(supports, supports[1:]):
        span = b - a
        r = rise or min(span * 0.42, 14)
        n = max(8, int(span / 1.2))
        ss = np.linspace(a, b, n + 1)
        x = np.linspace(-1, 1, n + 1)
        if kind == "arch":
            low = under - depth * 0.6 - r * (1 - np.sqrt(np.maximum(0, 1 - (x * 0.985) ** 2)))
            half = w - 0.35
            for side in (-1, 1):
                topline = np.array([track.side(s, side * half, under) for s in ss])
                arch = np.array([track.side(s, side * half, z) for s, z in zip(ss, low)])
                g = np.stack([arch, topline] if side > 0 else [topline, arch])
                m.grid(g, mat, smooth=False)
                # A raised ring marks the arch.
                m.sweep(np.array([track.side(s, side * (half + 0.03), z + 0.3) for s, z in zip(ss, low)]), [(-0.08, -0.3), (0.08, -0.3), (0.08, 0.3), (-0.08, 0.3)], "arch_ring")
            soffit = np.stack([np.array([track.side(s, side * half, z) for s, z in zip(ss, low)]) for side in (-1, 1)])
            m.grid(soffit, mat)
        elif kind == "steel":
            curve = under - 0.5 - r * x**2
            for side in (-1, 1):
                m.ibeam(track.offset(side * (w - 0.7), under - 0.35, step, a, b), 0.4, 0.7, "steel_dark")
                rib = np.array([track.side(s, side * (w - 0.7), z) for s, z in zip(ss, curve)])
                m.ibeam(rib, 0.45, 0.8, "steel_dark", t=0.05)
                k = max(4, round(span / 3.5))
                for i in range(1, k):
                    s = a + span * i / k
                    xx = -1 + 2 * i / k
                    z = under - 0.5 - r * xx * xx
                    if under - 0.7 - z > 0.4:
                        m.beam(track.side(s, side * (w - 0.7), z), track.side(s, side * (w - 0.7), under - 0.6), 0.22, 0.22, "steel_dark", up=(1, 0, 0.01))
                        if side > 0:
                            m.beam(track.side(s, w - 0.7, z), track.side(s, 0.7 - w, z), 0.18, 0.18, "steel_dark")
            for i in range(k):
                s, e = a + span * i / k, a + span * (i + 1) / k
                z = lambda q: under - 0.5 - r * (-1 + 2 * q / k) ** 2
                m.beam(track.side(s, w - 0.7, z(i)), track.side(e, 0.7 - w, z(i + 1)), 0.1, 0.1, "steel_dark")
        elif kind == "lattice":
            # The deck hangs between two riveted girders that rise beside the train.
            n = max(1, round(span / 40))
            for side in (-1, 1):
                for j in range(n):
                    lattice(m, track.side(a + span * j / n, side * (w + 0.2), under - 0.5), track.side(a + span * (j + 1) / n, side * (w + 0.2), under - 0.5), depth=2.5, width=0.34, chord=0.24, web=0.16, rivets=True, panels=round(span / n / 2.2), brace=False)
            for s in np.linspace(a, b, max(3, round(span / 2.2)) + 1):
                m.ibeam([track.side(s, -w - 0.2, under - 0.25), track.side(s, w + 0.2, under - 0.25)], 0.26, 0.5, "steel_dark")
            for side in (-1, 1):
                m.ibeam(track.offset(side * 0.8, under - 0.2, step, a, b), 0.22, 0.4, "steel_dark")
        else:
            for side in (-1, 1):
                m.ibeam(track.offset(side * (w - 1.0), under - depth / 2, step, a, b), 0.5, depth, "steel_dark", t=0.05)
            for s in np.linspace(a, b, max(3, round(span / 3)) + 1):
                m.beam(track.side(s, 1.0 - w, under - depth * 0.4), track.side(s, w - 1.0, under - depth * 0.4), 0.2, 0.5, "steel_dark")
    for s in supports:
        p = track.at(s)
        h = track.heading(s)
        foot = ground(p[0], p[1])
        head = {"arch": under - depth * 0.6, "steel": under, "beam": under - depth, "lattice": under - 0.5}[kind]
        if head - foot > 1.5:
            keep = m.matrix
            m.matrix = m.matrix @ np.array(place(p[0], p[1], p[2], rz=math.atan2(-h[0], h[1])))
            pier(m, 0, 0, head, foot - p[2], w=width - 0.5 if kind == "arch" else leg[0], d=leg[1], head=1.4, flare=0.0 if kind == "arch" else 0.5, mat=mat)
            m.matrix = keep
    if lamps:
        for i, s in enumerate(np.arange(s0 + lamps / 2, s1, lamps)):
            h = track.heading(s)
            side = 1 if i % 2 else -1
            p = track.side(s, side * (w - 0.11), top + 0.45)
            m.rod(p, p + vec(0, 0, 3.2), 0.04, "steel_dark", 6)
            q = p + vec(0, 0, 3.2) - unit(np.cross(h, (0, 0, 1))) * side * 0.6
            m.rod(p + vec(0, 0, 3.2), q, 0.03, "steel_dark", 6)
            m.ball(q - vec(0, 0, 0.1), 0.13, "lamp", 8, 6)


CAR = 18.0


@lru_cache(None)
def car(cab=0):
    """A red commuter car along +Y with its wheels at z = 0. You can see through it. `cab` is 1 or -1 for a driver's end."""
    m = Mesh(f"car{cab}")
    half, floor, sill, head, eave = 1.5, 1.05, 1.88, 2.98, 3.2
    layout = [("end", 0.6)] + [("win", 2.3)] * 2 + [("door", 1.5)] + [("win", 2.3)] * 2 + [("door", 1.5)] + [("win", 2.3)] * 2 + [("end", 0.6)]
    L = sum(w for _, w in layout)
    base = m.matrix
    for turn in (1, -1):
        m.matrix = np.array(place(turn * half, 0, 0, rz=turn * math.pi / 2))
        x = -L / 2
        for kind, w in layout:
            x1 = x + w
            if kind == "end":
                m.slab(x, x1, 0, 0.05, 0.95, eave, "train_red")
            elif kind == "win":
                hole = rect_outline(x + 0.16, x1 - 0.16, sill, head, 0.13)
                m.holed(x, x1, 0.95, eave, hole, "train_red", 0, 0.07, "rubber")
                ring = np.array([(p[0], 0.0, p[1]) for p in [*hole, hole[0]]])
                m.tube(ring, 0.035, "rubber", 6, caps=False)
                m.add([(x + 0.1, 0.05, sill - 0.05), (x1 - 0.1, 0.05, sill - 0.05), (x1 - 0.1, 0.05, head + 0.05), (x + 0.1, 0.05, head + 0.05)], [(0, 1, 2, 3)], "train_glass")
                # A hopper light opens at the top of every window.
                m.slab(x + 0.16, x1 - 0.16, 0.0, 0.06, head - 0.33, head - 0.29, "rubber")
            else:
                hole = rect_outline(x + 0.08, x1 - 0.08, 1.0, head + 0.08, 0.1)
                m.holed(x, x1, 0.95, eave, hole, "train_red", 0, 0.08, "train_red")
                mid = (x + x1) / 2
                for a, b in ((x + 0.08, mid - 0.008), (mid + 0.008, x1 - 0.08)):
                    m.holed(a, b, 1.0, head + 0.08, rect_outline(a + 0.12, b - 0.12, sill - 0.1, head - 0.08, 0.1), "train_red", 0.06, 0.04, "rubber")
                    m.add([(a + 0.1, 0.09, sill - 0.15), (b - 0.1, 0.09, sill - 0.15), (b - 0.1, 0.09, head), (a + 0.1, 0.09, head)], [(0, 1, 2, 3)], "train_glass")
            x = x1
        # Aluminum drip rails above and below the glass, and the curve under the floor.
        m.slab(-L / 2, L / 2, -0.035, 0.0, sill - 0.13, sill - 0.08, "aluminum", 0.008)
        m.slab(-L / 2, L / 2, -0.03, 0.0, eave - 0.06, eave - 0.02, "aluminum", 0.008)
        m.slab(-L / 2, L / 2, -0.02, 0.0, 1.12, 1.2, "train_cream")
        side = [(0, 0.95), (0.02, 0.7), (0.1, 0.5), (0.28, 0.42)]
        m.sweep([(-L / 2, 0, 0), (L / 2, 0, 0)], [(-a, b) for a, b in side], "train_red", closed=False, smooth=True)
        roof = [(0.0, eave), (0.05, 3.36), (0.22, 3.55), (0.6, 3.68), (1.5, 3.74)]
        m.sweep([(-L / 2, 0, 0), (L / 2, 0, 0)], [(-a, b) for a, b in roof][::-1], "train_roof", closed=False, smooth=True)
        m.slab(-L / 2, L / 2, -0.06, 0.02, eave - 0.01, eave + 0.05, "train_roof", 0.01)
    m.matrix = base
    m.slab(-1.45, 1.45, -L / 2, L / 2, floor - 0.12, floor, "train_floor")
    m.slab(-1.42, 1.42, -L / 2, L / 2, 3.28, 3.32, "train_wall")
    for x in (-0.62, 0.62):
        m.slab(x - 0.09, x + 0.09, -L / 2 + 0.5, L / 2 - 0.5, 3.22, 3.28, "lamp_train")
    for y in (-L / 2, L / 2):
        s = 1 if y > 0 else -1
        if s != cab:
            m.holed(-1.5, 1.5, 0.95, eave, rect_outline(-0.5, 0.5, 1.05, 3.0, 0.08), "train_wall", y, 0.02)
        roof = [(-1.5, eave), (1.5, eave), (1.45, 3.36), (1.28, 3.55), (0.9, 3.68), (0, 3.74), (-0.9, 3.68), (-1.28, 3.55), (-1.45, 3.36)]
        m.plate(roof, y - 0.03, y + 0.03, "train_red")
        if s == cab:
            m.at(0, y, 0, rz=0 if s < 0 else math.pi)
            m.holed(-1.5, 0, 0.6, eave, rect_outline(-1.3, -0.12, sill - 0.1, head, 0.14), "train_red", -0.04, 0.08, "rubber")
            m.holed(0, 1.5, 0.6, eave, rect_outline(0.12, 1.3, sill - 0.1, head, 0.14), "train_red", -0.04, 0.08, "rubber")
            for x in (-0.71, 0.71):
                m.slab(x - 0.6, x + 0.6, 0.0, 0.02, sill - 0.15, head + 0.05, "train_glass")
            for x in (-1.05, 1.05):
                m.tube([(x, -0.03, 1.25), (x, -0.1, 1.25)], 0.13, "aluminum", 16)
                m.tube([(x, -0.09, 1.25), (x, -0.105, 1.25)], 0.1, "headlamp" if s > 0 else "tail_lamp", 16)
            m.slab(-1.2, 1.2, -0.28, 0.05, 0.55, 0.85, "steel_dark", 0.04)
            m.matrix = base
        else:
            for i in range(4):
                k = 0.06 * (i % 2)
                for x in (-0.62 + k, 0.62 - k):
                    m.box((x, y + s * (0.05 + 0.08 * i), 2.05), (0.08, 0.07, 2.1), "rubber")
                m.box((0, y + s * (0.05 + 0.08 * i), 3.1 - k), (1.3, 0.07, 0.08), "rubber")
                m.box((0, y + s * (0.05 + 0.08 * i), 1.0), (1.3, 0.07, 0.08), "rubber")
    # Seats run along the walls, with poles by the doors.
    for x in (-1.2, 1.2):
        for y0, y1 in ((-8.0, -4.0), (-2.2, 2.2), (4.0, 8.0)):
            m.slab(x - 0.22, x + 0.22, y0, y1, 1.38, 1.5, "seat", 0.04)
            m.slab(x + (0.16 if x > 0 else -0.22), x + (0.22 if x > 0 else -0.16), y0, y1, 1.5, 1.86, "seat", 0.03)
    for y in (-3.9, -2.3, 2.3, 3.9):
        for x in (-0.95, 0.95):
            m.rod((x, y, floor), (x, y, 3.28), 0.018, "brass")
    for x in (-0.95, 0.95):
        m.rod((x, -8, 2.95), (x, 8, 2.95), 0.016, "brass")
    for y in (-6.3, 6.3):
        m.slab(-1.05, 1.05, y - 1.5, y + 1.5, 0.35, 0.75, "steel_dark", 0.05)
        for dy in (-1.0, 1.0):
            for x in (-0.72, 0.72):
                m.tube([(x - 0.06, y + dy, 0.42), (x + 0.06, y + dy, 0.42)], 0.42, "steel_dark", 20)
    m.slab(-1.1, 1.1, -3.5, 3.5, 0.45, 0.9, "steel_dark", 0.06)
    for y in (-5, 0, 5):
        m.slab(-0.55, 0.55, y - 1.1, y + 1.1, 3.7, 3.95, "train_roof", 0.06)
    return m


# ------------------------------------------------------------------ mains


def main(m, points, r=0.9, collars=(), joint=2.4, mat="ceramic", sides=40, bolts=True):
    """A glazed ceramic steam main. `collars` lists where the brass collars sit, as distances along it."""
    t = Track(points)
    m.tube(points, r, mat, sides)
    for s in collars:
        d = t.heading(s, 0.2)
        p = t.at(s)
        m.tube([p - d * 0.24, p - d * 0.2, p - d * 0.09, p - d * 0.085, p + d * 0.085, p + d * 0.09, p + d * 0.2, p + d * 0.24], np.array([1.0, 1.05, 1.05, 1.13, 1.13, 1.05, 1.05, 1.0]) * r, "brass", sides, smooth=False)
        if bolts:
            f = unit(np.cross(d, (0.3, 0.5, 0.81)))
            g = np.cross(d, f)
            for i in range(16):
                a = TAU * i / 16
                q = p + (f * math.cos(a) + g * math.sin(a)) * r * 1.09
                m.rod(q - d * 0.13, q + d * 0.13, r * 0.028 + 0.012, "brass", 6)
    return t


def saddle(m, p, r, down, mat="steel_dark", w=0.35):
    """A cradle that carries a level main, standing on `down` meters of post."""
    x, y, z = p
    for s in (-1, 1):
        m.beam((x + s * r * 0.75, y, z - r * 0.55), (x + s * r * 0.75, y, z - r - down), w * 0.6, w * 0.5, mat, 0.01)
    m.slab(x - r * 1.05, x + r * 1.05, y - w / 2, y + w / 2, z - r - 0.3, z - r - 0.02, mat, 0.02)


def bracket(m, p, r, wall, mat="steel_dark"):
    """Arms from a wall that carry a main running along Y. `wall` is the x of the wall."""
    x, y, z = p
    s = 1 if wall > x else -1
    far = x - s * r * 1.15
    m.beam((wall, y, z - r - 0.12), (far, y, z - r - 0.12), 0.2, 0.24, mat, 0.01)
    m.beam((wall, y, z - r - 1.9), (far + s * 0.3, y, z - r - 0.25), 0.14, 0.16, mat, 0.01)
    m.box((wall - s * 0.02, y, z - r - 1.0), (0.05, 0.4, 2.4), mat, 0.01)
    ring = [(x + math.cos(a) * r * 1.03, y, z + math.sin(a) * r * 1.03) for a in np.linspace(0, TAU, 33)]
    m.sweep(ring, [(-0.08, -0.02), (0.08, -0.02), (0.08, 0.02), (-0.08, 0.02)], mat, up=(0, 1, 0))


# ------------------------------------------------------------------ facades


def bars(m, outline, nx, nz, y, mat="frame", t=0.04, edge=0.07):
    """A window frame that follows the opening, with glazing bars."""
    o = np.asarray(outline, float)
    ring = np.array([(a, y, b) for a, b in [*o, o[0]]])
    m.tube(ring, edge * 0.55, mat, 4, caps=False, smooth=False)
    x0, x1, z0, z1 = o[:, 0].min(), o[:, 0].max(), o[:, 1].min(), o[:, 1].max()
    for i in range(1, nx):
        x = x0 + (x1 - x0) * i / nx
        top = _height(o, x)
        m.slab(x - t / 2, x + t / 2, y - 0.025, y + 0.025, z0, top, mat)
    for i in range(1, nz):
        z = z0 + (z1 - z0) * i / nz
        a, b = _width(o, z)
        m.slab(a, b, y - 0.02, y + 0.02, z - t / 2, z + t / 2, mat)


def _height(o, x):
    zs = []
    for a, b in zip(o, np.roll(o, -1, axis=0)):
        if (a[0] - x) * (b[0] - x) <= 0 and abs(a[0] - b[0]) > 1e-9:
            zs.append(a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]))
    return max(zs)


def _width(o, z):
    xs = []
    for a, b in zip(o, np.roll(o, -1, axis=0)):
        if (a[1] - z) * (b[1] - z) <= 0 and abs(a[1] - b[1]) > 1e-9:
            xs.append(a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]))
    return min(xs), max(xs)


def pane(m, outline, y, mat="window"):
    """Glass over a lit room. Its UVs run from 0 to 1 over the opening."""
    o = np.asarray(outline, float)
    lo, hi = o.min(0), o.max(0)
    m.add(np.stack([o[:, 0], np.full(len(o), y), o[:, 1]], 1), [tuple(range(len(o)))], mat, uv=(o - lo) / (hi - lo))


@lru_cache(None)
def bay(style, w, h):
    """One bay of a facade, from (0, 0) to (w, h), facing -Y."""
    m = Mesh(f"bay_{style}", seed=sum(map(ord, style)))
    c = w / 2
    if style in ("brick", "brick_dark"):
        ww, sill, top = min(1.5, w - 1.0), 0.75, h - 0.55
        o = arch_outline(c - ww / 2, c + ww / 2, sill, top, rise=0.28)
        m.holed(0, w, 0, h, o, "brick", 0, 0.24)
        bars(m, o, 3, 5, 0.16)
        pane(m, o, 0.19)
        m.slab(c - ww / 2 - 0.12, c + ww / 2 + 0.12, -0.09, 0.2, sill - 0.11, sill, "stone", 0.015)
        # A soldier course over the head.
        for i in range(11):
            t = -1 + 2 * i / 10
            a = t * 0.36
            m.box((c + t * (ww / 2 + 0.02), -0.012, top - 0.28 * t * t + 0.14), (0.13, 0.05, 0.27), "brick_soldier", 0.006, rot=np.array(place(ry=a).to_3x3()))
    elif style == "works":
        ww, sill, top = w - 0.7, 0.55, h - 0.35
        o = arch_outline(c - ww / 2, c + ww / 2, sill, top, rise=0.45)
        m.holed(0, w, 0, h, o, "brick", 0, 0.3)
        bars(m, o, 5, 5, 0.2, "frame", 0.05, 0.09)
        pane(m, o, 0.23)
        m.slab(c - ww / 2 - 0.1, c + ww / 2 + 0.1, -0.1, 0.25, sill - 0.14, sill, "stone", 0.02)
        m.slab(-0.22, 0.22, -0.14, 0, 0, h, "brick", 0.01)
        m.slab(w - 0.22, w + 0.22, -0.14, 0, 0, h, "brick", 0.01)
    elif style == "steel":
        # A steel frame with cast panels below the glass.
        for x in (0, w):
            m.slab(x - 0.11, x + 0.11, -0.12, 0.2, 0, h, "steel_green", 0.012)
        for z in (0.0, h - 0.3):
            m.slab(0, w, -0.08, 0.2, z, z + 0.3, "steel_green", 0.012)
        m.slab(0.1, w - 0.1, 0.02, 0.12, 0.3, 0.95, "steel_green", 0.01)
        m.slab(0.3, w - 0.3, -0.005, 0.03, 0.42, 0.83, "steel_green", 0.02)
        o = rect_outline(0.11, w - 0.11, 0.95, h - 0.3)
        bars(m, o, 4, 3, 0.08, "frame", 0.045, 0.08)
        pane(m, o, 0.12)
    elif style == "blank":
        m.add([(0, 0, 0), (w, 0, 0), (w, 0, h), (0, 0, h)], [(0, 1, 2, 3)], "brick")
    elif style == "shop":
        m.slab(0, 0.25, -0.12, 0.3, 0, h, "steel_green", 0.02)
        m.slab(w - 0.25, w, -0.12, 0.3, 0, h, "steel_green", 0.02)
        m.slab(0, w, -0.2, 0.3, h - 0.65, h, "sign", 0.02)
        m.slab(0.25, w - 0.25, 0.0, 0.3, 0, 0.55, "door", 0.02)
        o = rect_outline(0.25, w - 0.25, 0.55, h - 0.65)
        bars(m, o, 3, 2, 0.12, "frame", 0.06, 0.09)
        pane(m, o, 0.17, "window_shop")
    elif style == "door":
        o = rect_outline(c - 0.55, c + 0.55, 0.0, 2.25)
        m.holed(0, w, 0, h, o, "brick", 0, 0.25)
        door(m, c, 0, 0.24)
    elif style == "bath":
        # The tall arched windows of a bathhouse.
        ww = min(2.6, w - 0.9)
        o = arch_outline(c - ww / 2, c + ww / 2, 0.45, h - 0.5)
        m.holed(0, w, 0, h, o, "brick", 0, 0.4)
        bars(m, o, 5, 6, 0.28, "frame", 0.05, 0.1)
        pane(m, o, 0.32, "window_bath")
        m.slab(c - ww / 2 - 0.15, c + ww / 2 + 0.15, -0.12, 0.3, 0.27, 0.45, "stone", 0.02)
    elif style == "concrete":
        o = rect_outline(0.5, w - 0.5, 0.85, h - 0.45)
        m.holed(0, w, 0, h, o, "concrete", 0, 0.25)
        bars(m, o, 3, 1, 0.17, "frame", 0.05, 0.08)
        pane(m, o, 0.2)
    return m


def facade(m, w, floors, style="brick", ground=None, bays=None, h=FLOOR, ground_h=None, skip=0.0, seed=0, mix=()):
    """A wall of bays from x = 0 to w, facing -Y. Returns its height."""
    rng = np.random.default_rng(seed)
    n = bays or max(1, round(w / 3.0))
    bw = w / n
    z = 0
    keep = m.matrix
    for f in range(floors):
        fh = (ground_h or h) if f == 0 and ground else h
        for i in range(n):
            kind = style
            if f == 0 and ground:
                kind = "door" if ground == "shop" and (i + seed) % 4 == 2 else ground
            elif mix and rng.random() < 0.3:
                kind = rng.choice(mix)
            elif rng.random() < skip:
                kind = "blank"
            m.matrix = keep @ np.array(place(i * bw, 0, z))
            m.copies(bay(str(kind), round(bw, 3), round(fh, 3)), [np.eye(4)])
        z += fh
        m.matrix = keep
        if f < floors - 1 and (f == 0 or f % 2 == 0):
            m.slab(0, w, -0.12, 0.05, z - 0.16, z + 0.02, "stone", 0.02)
    return z


def building(m, w, d, floors, style="brick", ground=None, roof="parapet", seed=0, sides=True, ground_h=None, mix=()):
    """A block with its front on y = 0, x from 0 to w, reaching back to y = d."""
    keep = m.matrix
    h = facade(m, w, floors, style, ground, seed=seed, ground_h=ground_h, mix=mix)
    if sides:
        m.matrix = keep @ np.array(place(0, d, 0, rz=-math.pi / 2))
        facade(m, d, floors, style, "blank" if ground else None, seed=seed + 1, ground_h=ground_h, skip=0.35)
        m.matrix = keep @ np.array(place(w, 0, 0, rz=math.pi / 2))
        facade(m, d, floors, style, "blank" if ground else None, seed=seed + 2, ground_h=ground_h, skip=0.35)
    m.matrix = keep
    m.slab(0.0, w, 0.35, d, h - 0.3, h, "roofing")
    # The cornice is stone and throws water clear of the wall.
    m.sweep([(0, d, h), (0, 0, h), (w, 0, h), (w, d, h)], [(-0.02, -0.35), (0.06, -0.35), (0.3, -0.05), (0.32, 0.12), (-0.02, 0.18)], "stone")
    if roof == "parapet":
        for a, b, c, e in ((0, w, 0, 0.3), (0, 0.3, 0, d), (w - 0.3, w, 0, d), (0, w, d - 0.3, d)):
            m.slab(a, b, c, e, h, h + 0.75, "brick", 0.02)
            m.slab(a - 0.05, b + 0.05, c - 0.05, e + 0.05, h + 0.75, h + 0.85, "stone", 0.02)
    m.matrix = keep
    return h


def downpipe(m, x, y, top, bottom=0.0, r=0.06, mat="steel_dark"):
    """A rain pipe down a wall that faces -Y, with a hopper and straps."""
    m.rod((x, y - r - 0.05, bottom), (x, y - r - 0.05, top), r, mat, 8)
    m.slab(x - 0.16, x + 0.16, y - 0.28, y, top, top + 0.3, mat, 0.02)
    for z in np.arange(bottom + 1, top, 2.4):
        m.slab(x - r - 0.05, x + r + 0.05, y - 2 * r - 0.07, y, z, z + 0.06, mat)


def chimney(m, x, y, z, h, r=0.5, mat="brick"):
    m.lathe([(r * 1.35, z), (r * 1.35, z + 0.8), (r * 1.1, z + 0.9), (r, z + h - 0.7), (r * 1.2, z + h - 0.6), (r * 1.2, z + h - 0.15), (r * 1.05, z + h), (r * 0.7, z + h), (r * 0.7, z + h - 1)], mat, 20, (x, y, 0), smooth=False)


def tank(m, x, y, z, r=1.4, h=2.2):
    """A water tank on legs."""
    for i in range(4):
        a = TAU * (i + 0.5) / 4
        m.beam((x + math.cos(a) * r * 0.8, y + math.sin(a) * r * 0.8, z), (x + math.cos(a) * r * 0.8, y + math.sin(a) * r * 0.8, z + 1.6), 0.12, 0.12, "steel_dark", up=(1, 0, 0))
    m.lathe([(0.01, z + 1.6), (r, z + 1.6), (r, z + 1.6 + h), (r * 1.06, z + 1.62 + h), (0.01, z + 2.2 + h)], "timber", 24, (x, y, 0), smooth=False)
    for k in (0.15, 0.5, 0.85):
        m.lathe([(r * 1.015, z + 1.6 + h * k - 0.03), (r * 1.015, z + 1.6 + h * k + 0.03)], "steel_dark", 24, (x, y, 0))


# ------------------------------------------------------------------ homes above


@lru_cache(None)
def home(kind=0, w=6.0, d=9.0):
    """One home of the stepped housing: x from 0 to w, balcony at the front, facing -Y. It is one floor tall."""
    m = Mesh(f"home{kind}", seed=kind + 3)
    b = 2.2  # balcony depth
    m.slab(0, w, 0, d, -0.3, 0, "concrete", 0.02)
    for x in (0, w - 0.25):
        m.slab(x, x + 0.25, 0.5, d, 0, FLOOR - 0.3, "concrete", 0.02)
    # A planter forms the front of the balcony.
    m.slab(0, w, 0, 0.12, -0.3, 0.85, "concrete", 0.025)
    m.slab(0, w, 0.55, 0.67, 0, 0.75, "concrete", 0.02)
    m.slab(0.1, w - 0.1, 0.1, 0.57, 0.5, 0.68, "soil")
    # The glazed wall.
    y = b
    if kind % 3 == 0:
        parts = [("glass", 0.25, 3.6), ("door", 3.6, 4.7), ("wall", 4.7, w - 0.25)]
    elif kind % 3 == 1:
        parts = [("wall", 0.25, 1.2), ("door", 1.2, 2.3), ("glass", 2.3, w - 0.25)]
    else:
        parts = [("glass", 0.25, 2.6), ("wall", 2.6, 3.3), ("glass", 3.3, w - 0.25)]
    top = FLOOR - 0.3
    for what, x0, x1 in parts:
        if what == "wall":
            m.slab(x0, x1, y, y + 0.15, 0, top, "concrete", 0.01)
        else:
            o = rect_outline(x0 + 0.03, x1 - 0.03, 0.05 if what == "door" else 0.4, top - 0.25)
            bars(m, o, 1 if what == "door" else 3, 1, y + 0.05, "frame", 0.05, 0.09)
            pane(m, o, y + 0.1, "window_home")
            m.slab(x0, x1, y, y + 0.15, top - 0.25, top, "timber")
            if what == "glass":
                m.slab(x0, x1, y, y + 0.15, 0, 0.4, "timber")
        m.slab(0.3, w - 0.3, 0.7, b, top - 0.12, top - 0.06, "awning_cloth") if kind == 3 else None
    return m


# ------------------------------------------------------------------ the sun


def solar_fan(m, radius=26.0, spread=200.0, tilt=28.0, mast=20.0, petals=10, rings=11, panes=4, yaw=0.0):
    """A fan of thin amber glass on a steel lattice frame. The mast stands at the origin; the fan opens upward and faces -Y.

    Stretchers carry the main ribs from halfway down the mast, and stays run from their ends to the foot.
    """
    keep = m.matrix
    m.matrix = m.matrix @ np.array(place(rz=yaw))
    hub = vec(0, 0, mast)
    sp, tl = math.radians(spread), math.radians(tilt)
    n = petals * panes

    def at(a, t):
        """Angle around the fan and distance from the hub, 0 to 1."""
        frac = (a / sp + 0.5) * petals
        scallop = 1 + 0.05 * math.sin(math.pi * (frac % 1)) * t**3
        rad = 1.6 + (radius - 1.6) * t * scallop
        x, z = math.sin(a) * rad, math.cos(a) * rad * 0.92
        y = -radius * 0.24 * t**1.9  # the fan is dished towards the sun
        return hub + vec(x, y * math.cos(tl) - z * math.sin(tl), z * math.cos(tl) + y * math.sin(tl))

    angles = np.linspace(-sp / 2, sp / 2, n + 1)
    ts = np.linspace(0.0, 1.0, rings + 1) ** 0.85
    g = np.array([[at(a, t) for a in angles] for t in ts])
    for i in range(rings):
        for j in range(n):
            q = np.array([g[i, j], g[i, j + 1], g[i + 1, j + 1], g[i + 1, j]])
            c = q.mean(0)
            m.add(c + (q - c) * 0.985, [(0, 1, 2, 3)], "solar", uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    for j, a in enumerate(angles):
        big = j % panes == 0
        rib = np.array([at(a, t) for t in np.linspace(0, 1, 15)])
        if big:
            back = np.array([p + vec(0, 1, 0.25) * (0.9 * math.sin(math.pi * min(1, t * 0.9 + 0.1)) + 0.06) for p, t in zip(rib, np.linspace(0, 1, 15))])
            m.tube(rib, np.linspace(0.13, 0.07, 15), "fan_frame", 8)
            m.tube(back, np.linspace(0.16, 0.06, 15), "fan_frame", 8)
            for k in range(14):
                m.rod(rib[k], back[k + 1], 0.035, "fan_frame", 5)
                m.rod(back[k], rib[k], 0.035, "fan_frame", 5)
        else:
            m.tube(rib, 0.045, "fan_frame", 5)
    for i, t in enumerate(ts[1:], 1):
        ring = np.array([at(a, t) for a in np.linspace(-sp / 2, sp / 2, n * 2 + 1)])
        m.tube(ring, 0.1 if i == rings else 0.045, "fan_frame", 6)
    # The mast is a tapering tripod with ties, and a cast hub.
    feet = [vec(math.cos(a) * 3.4, math.sin(a) * 3.4 + 1.2, 0) for a in (math.radians(90), math.radians(210), math.radians(330))]
    neck = hub + vec(0, 0.8, -1.2)
    for k, f in enumerate(feet):
        e = neck + (f - neck) * vec(0.12, 0.12, 0)
        m.tube([f, f * 0.5 + e * 0.5, e], [0.42, 0.34, 0.24], "fan_frame", 14)
        m.box(f + vec(0, 0, 0.35), (1.5, 1.5, 0.9), "concrete", 0.06)
    for u in (0.2, 0.42, 0.64, 0.84):
        c = [f + ((neck + (f - neck) * vec(0.12, 0.12, 0)) - f) * u for f in feet]
        for p, q in zip(c, c[1:] + c[:1]):
            m.rod(p, q, 0.08, "fan_frame", 8)
    m.tube([hub + vec(-1.1, 0.3, 0), hub + vec(1.1, 0.3, 0)], 0.75, "steel_dark", 20)
    m.tube([neck, hub + vec(0, 0.3, 0)], 0.5, "steel_dark", 16)
    low = vec(0, 1.2, mast * 0.55)
    for j in range(0, petals + 1):
        a = angles[j * panes]
        p = at(a, 0.62) + vec(0, 0.9, 0.2)
        if j % 2 == 0 or petals < 8:
            m.tube([low, (low + p) / 2 + vec(0, 0.2, 0), p], [0.13, 0.11, 0.07], "fan_frame", 8)
    m.lathe([(0.8, mast * 0.55 - 0.5), (0.9, mast * 0.55 - 0.3), (0.9, mast * 0.55 + 0.3), (0.8, mast * 0.55 + 0.5)], "steel_dark", 18, (0, 1.2, 0))
    anchors = []
    for a, side in ((angles[0], -1), (angles[-1], 1), (angles[2 * panes], -1), (angles[-1 - 2 * panes], 1)):
        p = at(a, 0.97)
        q = vec(side * 9 * (1 if abs(a) > 1.2 else 0.55), 10, 0.3)
        m.rod(p, q, 0.03, "cable", 6)
        m.box(q - vec(0, 0, 0.15), (0.9, 0.9, 0.7), "concrete", 0.05)
        anchors.append(q)
    m.matrix = keep


# ------------------------------------------------------------------ the market


@lru_cache(None)
def stall(seed=0, w=4.6, d=3.0, cloth="awning"):
    """A covered stall: a counter in front, shelves behind and a cloth roof on a steel frame. It serves customers at -Y."""
    m = Mesh(f"stall{seed}", seed=seed + 9)
    rng = m.rng
    posts = [(-w / 2, 0), (w / 2, 0), (-w / 2, d), (w / 2, d)]
    for x, y in posts:
        h = 2.45 if y == 0 else 3.1
        m.slab(x - 0.035, x + 0.035, y - 0.035, y + 0.035, 0, h, "steel_dark", 0.006)
        m.slab(x - 0.09, x + 0.09, y - 0.09, y + 0.09, 0, 0.03, "steel_dark")
    for x in (-w / 2, w / 2):
        m.beam((x, 0, 2.45), (x, d, 3.1), 0.05, 0.05, "steel_dark")
        m.beam((x, 0, 2.45), (x, -1.0, 2.3), 0.04, 0.04, "steel_dark")
        m.beam((x, 0, 1.9), (x, -0.9, 2.3), 0.03, 0.03, "steel_dark")
    for y, z in ((0, 2.45), (d, 3.1), (-1.0, 2.3)):
        m.beam((-w / 2, y, z), (w / 2, y, z), 0.05, 0.05, "steel_dark")
    # Cloth sags between its rafters and ends in a valance.
    nx, ny = 24, 8
    xs = np.linspace(-w / 2 - 0.2, w / 2 + 0.2, nx + 1)
    ys = np.linspace(-1.15, d + 0.15, ny + 1)
    g = np.zeros((ny + 1, nx + 1, 3))
    for i, y in enumerate(ys):
        z = 2.45 + 0.65 * y / d if y > 0 else 2.45 + 0.15 * y
        for j, x in enumerate(xs):
            sag = 0.07 * abs(math.sin(math.pi * (x / w * 4))) * (0.5 + 0.5 * math.sin(math.pi * i / ny))
            g[i, j] = (x, y, z + 0.06 - sag)
    uv = np.stack(np.meshgrid(xs, ys), -1)
    m.grid(g[:, ::-1], cloth, uv[:, ::-1], vary=rng.random())
    drop = np.stack([g[0], g[0] - vec(0, 0.02, 0.24) + np.array([(0, 0, 0.05 * abs(math.sin(j * math.pi / 3))) for j in range(nx + 1)])])
    m.grid(drop, cloth, np.stack([uv[0], uv[0] - (0, 0.25)]), vary=0.3)
    # Counter, back wall and shelves.
    m.slab(-w / 2 + 0.05, w / 2 - 0.05, 0.05, 0.6, 0, 0.92, "timber", 0.015)
    m.slab(-w / 2 - 0.02, w / 2 + 0.02, -0.02, 0.68, 0.92, 0.98, "counter", 0.012)
    m.slab(-w / 2, w / 2, d - 0.08, d, 0, 2.6, "timber")
    for z in (1.1, 1.6, 2.1):
        m.slab(-w / 2 + 0.2, w / 2 - 0.2, d - 0.42, d - 0.08, z, z + 0.035, "timber")
        x = -w / 2 + 0.35
        while x < w / 2 - 0.35:
            s = rng.uniform(0.06, 0.13)
            h = rng.uniform(0.12, 0.32)
            if rng.random() < 0.5:
                m.lathe([(0.01, z + 0.035), (s * 0.8, z + 0.035), (s, z + 0.035 + h * 0.6), (s * 0.6, z + 0.035 + h), (0.01, z + 0.035 + h)], str(rng.choice(["ceramic_small", "enamel_green", "brass", "enamel_blue"])), 10, (x, d - 0.26, 0))
            else:
                m.slab(x - s, x + s, d - 0.38, d - 0.14, z + 0.035, z + 0.035 + h, str(rng.choice(["timber", "enamel_green", "paper", "enamel_blue"])), 0.01)
            x += s * 2 + rng.uniform(0.02, 0.12)
    # What is for sale: crates of fruit, or pots on the boil.
    x = -w / 2 + 0.35
    while x < w / 2 - 0.4:
        if seed % 2:
            cw = 0.5
            m.slab(x, x + cw, 0.0, 0.42, 0.98, 1.02, "timber")
            for a, b, c, e in ((x, x + cw, 0.0, 0.02), (x, x + cw, 0.4, 0.42), (x, x + 0.02, 0, 0.42), (x + cw - 0.02, x + cw, 0, 0.42)):
                m.slab(a, b, c, e, 0.98, 1.12, "timber")
            fruit = str(rng.choice(["orange", "lemon", "apple", "leaf_solid"]))
            for i in range(26):
                m.ball((x + rng.uniform(0.06, cw - 0.06), rng.uniform(0.06, 0.36), 1.05 + rng.uniform(0, 0.12)), 0.042, fruit, 8, 5)
            x += cw + 0.06
        else:
            r = rng.uniform(0.14, 0.2)
            m.lathe([(0.01, 0.98), (r, 0.98), (r, 0.98 + r * 1.5), (r * 1.05, 0.98 + r * 1.55), (r * 0.94, 0.98 + r * 1.5), (r * 0.9, 0.98 + r * 1.2), (0.01, 0.98 + r * 1.2)], str(rng.choice(["aluminum", "brass", "enamel_blue"])), 18, (x + r, 0.3, 0))
            x += 2 * r + rng.uniform(0.15, 0.4)
    for x in (-w / 4, w / 4):
        m.rod((x, 0.4, 2.55), (x, 0.4, 2.2), 0.008, "steel_dark", 4)
        m.lathe([(0.02, 2.22), (0.06, 2.19), (0.19, 2.08), (0.185, 2.07)], "enamel_green", 16, (x, 0.4, 0))
        m.ball((x, 0.4, 2.08), 0.06, "lamp", 10, 6)
    if seed % 3 == 0:
        for i in range(4):
            x = -w / 2 + 0.6 + i * (w - 1.2) / 3
            m.lathe([(0.17, 0.66), (0.17, 0.7), (0.01, 0.71)], "timber", 14, (x, -0.55, 0))
            m.rod((x, -0.55, 0), (x, -0.55, 0.66), 0.025, "steel_dark")
            m.lathe([(0.16, 0.0), (0.15, 0.02), (0.02, 0.04)], "steel_dark", 14, (x, -0.55, 0))
    return m
