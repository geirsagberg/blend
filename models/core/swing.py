"""Swing: first person in a storm. Pom holds the line, the red train passes on the left and the landing lies ahead."""

import math

import air
import hand
import land
import look
import numpy as np
import parts
from mesh import Mesh, Track, catmull, place, put, rounded, unit, vec
from people import figure
from textures import sky as texture_sky

GRADE = {"exposure": 1.6, "glow": 0.5, "glow_from": 1.2, "contrast": 0.25, "vignette": 0.25, "paint": 3.0}
EYE = vec(0, 0, 44)
WATER = -14.0
ROOF = 34.0  # the landing
ANCHOR = EYE + vec(-2.4, 19.0, 6.4)
BREAK = look.direction(24, 14)  # where the clouds open


def left(x, y):
    """The bank on the left climbs away from the gorge."""
    edge = -18 - 0.10 * y - 14 * np.sin(y / 85 + 0.6)
    return WATER - 4 + 105 * np.clip((edge - x) / 190, 0, 1) ** 0.7


def right(x, y):
    edge = 80 + 0.55 * y + 16 * np.sin(y / 60)
    return WATER - 6 + 44 * np.clip((x - edge) / 90, 0, 1) ** 0.7


def ground(x, y):
    return np.maximum(left(x, y), right(x, y))


def build():
    look.set_air(reach=330, floor=WATER, height=95, color=(0.040, 0.092, 0.092), glow=(0.17, 0.30, 0.25), sun=BREAK, focus=4)
    look.wet = 1.0
    eye = air.camera(tuple(EYE), turn=(0.0, 1, -0.10), fov=92, roll=1.5)
    if look.clay:
        air.plain_sky((0.8, 0.8, 0.8), 0.7)
        air.sun(look.direction(60, 40), 2.6, (1, 1, 1), 3.0)

    rail()
    crane()
    landing()
    gorge()
    arm(eye)
    if not look.clay:
        storm(eye)


def storm(eye):
    def tint(g, color, v):
        # Repaint the clouds: ink teal in the folds, a pale green where they open.
        gap = g.vmath("DOT_PRODUCT", v, tuple(BREAK), out="Value").max(0) ** 14
        return g.curve(g.gray(color) * (0.40 + gap * 0.9), [(0.0, (0.004, 0.013, 0.016)), (0.12, (0.012, 0.042, 0.046)), (0.32, (0.045, 0.13, 0.125)), (0.62, (0.22, 0.42, 0.34)), (1.0, (0.85, 1.0, 0.76))])

    air.sky(texture_sky("overcast_soil_puresky", "8k"), turn=200, tint=tint, horizon=(-0.05, 0.16, 0.85))
    air.sun(look.direction(24, 32), 0.55, (0.72, 1.0, 0.86), 25)
    air.rain(eye, 5200, wind=(-0.34, -0.12, -1.0), alpha=0.24, strength=0.7)
    # The roof is lit for the men who tend the pumps.
    for x, y in ((-7.1 + 0.8, 32), (5.6 - 0.8, 32), (-6.3, 44.5), (4.8, 44.5)):
        air.lamp((x, y, ROOF + 2.7), 900, (1, 0.58, 0.24), 0.1, glossy=False)
    air.lamp((-1.1, 41.3, ROOF + 2.4), 700, (1, 0.6, 0.26), 0.1)
    # Rain bursts on the girder.
    root, tip = vec(-15.5, 27.5, ANCHOR[2] + 0.1), vec(15.0, 16.4, ANCHOR[2] - 0.25)
    air.splashes([root + (tip - root) * t + vec(0, 0, 2.5) for t in np.linspace(0, 1, 90)], 1300, eye, 0.07)
    speed()
    plumes()


def speed():
    """The train moves half a meter while we look at it."""
    import bpy

    scene = bpy.context.scene
    scene.render.use_motion_blur = True
    scene.render.motion_blur_shutter = 0.5
    for o in [o for o in bpy.data.objects if o.name.startswith("train_")]:
        go = o.matrix_world.to_3x3().col[1] if "rider" not in o.name else bpy.data.objects[f"train_{o.name.split('_')[2].split('.')[0]}"].matrix_world.to_3x3().col[1]
        there = o.location.copy()
        for frame, k in ((0, -1), (2, 1)):
            o.location = there + go * 0.25 * k
            o.keyframe_insert("location", frame=frame)
        for layer in o.animation_data.action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    for f in bag.fcurves:
                        for point in f.keyframe_points:
                            point.interpolation = "LINEAR"
        o.location = there
    scene.frame_set(1)


def plumes():
    """Steam where it leaves the mains and the chimneys."""
    green, dusk = (0.33, 0.45, 0.39), (0.12, 0.19, 0.185)
    for foot, height, lean, seed, opacity in (
        ((9.6, 56.0, 33.2), 17, -0.45, 1, 0.8),
        ((6.0, 66, 46.2), 30, -0.5, 2, 0.75),
        ((15.0, 66, 46.2), 26, -0.5, 3, 0.6),
        ((-5.8, 43.4, 39.4), 15, -0.4, 7, 0.8),
        ((-11.4, 37, 8.0), 24, 0.1, 4, 0.9),
        ((9.5, 22, 14.0), 26, -0.3, 8, 0.5),
        ((20, 100, 4.0), 48, -0.4, 5, 0.6),
        ((62, 150, 0.0), 60, -0.4, 6, 0.5),
    ):
        air.steam(foot, height, lean, seed, sun=green, sky=dusk, light=(0.4, 0.8, 0.45), opacity=opacity)
    # The wheels throw water off the edge of the track.
    for i, y in enumerate((4.5, 6.5, 9.0, 12.0, 16.0, 21.0)):
        foot = (-1.15 - 0.231 * y, y, EYE[2] - 2.6)
        air.steam(foot, 2.7, -0.5, 1 + i % 4, sun=green, sky=(0.17, 0.25, 0.25), light=(0.4, 0.8, 0.45), opacity=0.36, start=0.14)


def rail():
    """The train passes 2 m away, then the line swings right across the gorge."""
    z = EYE[2] - 2.0
    d = unit(vec(-0.225, 0.974, 0))
    p = vec(-3.22, -0.75, z)
    pts = [p + d * k for k in (-60, -30, 0, 30, 58)] + [vec(-19, 86, z - 0.4), vec(-13, 116, z - 1), vec(8, 142, z - 2), vec(26, 168, z - 3), vec(26, 200, z - 4), vec(4, 232, z - 5), vec(-34, 262, z - 6), vec(-70, 300, z - 6)]
    track = Track(catmull(pts, 14))
    m = Mesh("viaduct", seed=2)
    near = 118.0
    s = [0, 31, 62, 93, near - 4]
    floor = lambda x, y: float(ground(np.array(x), np.array(y)))
    parts.viaduct(m, track, s, floor, "beam", width=4.3, rail=False, depth=1.7, leg=(2.0, 2.4))
    far = list(np.linspace(near - 4, track.length, 11))
    parts.viaduct(m, track, far, floor, "arch", width=5.2, rise=9, lamps=9)
    m.build()
    from solar import parts_car

    # Most stand by the glass; the seats run under the windows.
    riders = [("sit", 1.12, 7.7, -1.57, 0), ("read", 1.1, 8.7, 2.0, 0), ("strap", 1.12, -7.6, 1.5, 0), ("stand", 1.14, -6.9, 1.2, 1), ("read", 1.1, -5.2, 1.9, 2), ("sit", 1.1, -4.6, -1.57, 3), ("stand", 1.12, -3.4, 1.7, 2), ("strap", 1.08, -1.4, 1.3, 3), ("read", 1.12, -0.3, 1.8, 0), ("stand", 1.12, 1.6, 1.4, 1), ("sit", 1.1, 2.0, -1.57, 2), ("strap", 1.1, 4.7, 1.6, 2), ("stand", 1.14, 5.5, 1.1, 0)]
    for i in range(6):
        mid = 56.5 + i * (parts.CAR + 0.75)
        a, b = track.at(mid - 6.3), track.at(mid + 6.3)
        dd, c = b - a, (a + b) / 2
        where = place(c[0], c[1], c[2], rz=math.atan2(-dd[0], dd[1]))
        put(parts_car(1 if i == 5 else 0), where, f"train_{i}")
        for pose, x, y, rz, k in riders:
            if (i + k) % 5 != 4:
                put(figure(pose, k), where @ place(x, min(8.7, y + (i * 0.7) % 0.5), 1.05, rz=-rz), f"train_rider_{i}")


def crane():
    """A hammerhead harbor crane. Its mast stands on the left bank and its jib reaches over the gorge, with the driver's cab under the sky."""
    m = Mesh("crane", seed=3)
    root, tip = vec(-15.5, 27.5, ANCHOR[2] + 0.05), vec(15.0, 16.4, ANCHOR[2] - 0.3)
    d = unit(tip - root)
    side = unit(np.cross(d, (0, 0, 1)))
    at = parts.lattice(m, root - d * 12, tip, depth=2.3, width=1.7, chord=0.34, web=0.2, rivets=True, panels=16)
    # The mast, square and braced, down to its footing on the bank.
    w = 1.7
    foot = float(ground(np.array(root[0]), np.array(root[1])))
    c = [root + d * a * w + side * b * w for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    top = root[2] + 12
    for p in c:
        m.beam((p[0], p[1], foot), (p[0], p[1], top), 0.32, 0.32, "steel_dark", 0.02, up=(1, 0, 0))
    n = int((top - foot) / 3.2)
    for i in range(n):
        z0, z1 = foot + (top - foot) * i / n, foot + (top - foot) * (i + 1) / n
        for a, b in zip(c, c[1:] + c[:1]):
            m.beam((a[0], a[1], z0), (b[0], b[1], z0), 0.16, 0.16, "steel_dark")
            a, b = (a, b) if i % 2 else (b, a)
            m.beam((a[0], a[1], z0), (b[0], b[1], z1), 0.13, 0.13, "steel_dark")
    m.box((root[0], root[1], foot), (6.5, 6.5, 2.4), "concrete", 0.1)
    # Stays run from the masthead to the jib and the counterweight.
    head = vec(root[0], root[1], top)
    for t in (0.74, 0.96, 0.02):
        for s in (-1, 1):
            m.rod(head + side * s * w * 0.6, at(t, s, 2.3), 0.05, "cable", 8)
    m.box(root - d * 11 + vec(0, 0, 0.2), (2.6, 2.6, 2.2), "concrete", 0.08, rz=math.atan2(-d[0], d[1]))
    # The driver's cab hangs under the jib, reached by a ladder from the walk along the girder.
    base = root + d * np.linalg.norm(tip - root) * 0.72 - vec(0, 0, 3.35)
    m.at(place(*base, rz=math.atan2(d[1], d[0])))
    cab(m)
    for x in (-1.2, 1.2):
        for y in (-0.8, 0.8):
            m.beam((x, y, 2.8), (x, y, 3.5), 0.16, 0.16, "steel_dark", up=(1, 0, 0))
    m.at()
    # The plate Pom's claw has caught, with its bolts, on the near chord.
    p = ANCHOR
    j = p + d * 0 - side * 0
    out = -side if side[1] > 0 else side
    rot = np.stack([d, out, vec(0, 0, 1)], 1)
    q = j + out * (0.85 + 0.05) + vec(0, 0, 0.2)
    m.box(q, (0.62, 0.06, 0.6), "brass", 0.02, rot=rot)
    for a in (-0.22, 0.22):
        for b in (-0.2, 0.2):
            m.ball(q + d * a + out * 0.03 + vec(0, 0, b), 0.045, "brass", 8, 5)
    m.tube([q + out * 0.02, q + out * 0.16], 0.09, "steel_dark", 14)
    global HOOK
    HOOK = q + out * 0.15 - vec(0, 0, 0.02)
    m.build()


def cab(m):
    """2.6 m wide, glazed on every side."""
    m.slab(-1.5, 1.5, -1.2, 1.2, 0.0, 0.14, "steel_dark", 0.02)
    for turn, half in ((0, 1.15), (math.pi, 1.15), (math.pi / 2, 1.3), (-math.pi / 2, 1.3)):
        keep = m.matrix
        m.matrix = keep @ np.array(place(rz=turn)) @ np.array(place(0, -half, 0.14))
        w = 1.3 if half == 1.15 else 1.15
        from mesh import rect_outline

        o = rect_outline(-w + 0.45, w - 0.45, 0.85, 2.15)
        m.holed(-w, w, 0, 2.6, o, "steel_plate", 0, 0.1, "frame")
        parts.bars(m, o, 2, 2, 0.05, "frame", 0.05, 0.08)
        parts.pane(m, o, 0.08, "window_lit")
        for x in (-w, w):
            m.slab(x - 0.06, x + 0.06, -0.06, 0.06, 0, 2.6, "steel_dark", 0.01)
        m.matrix = keep
    m.slab(-1.55, 1.55, -1.4, 1.4, 2.74, 2.86, "steel_dark", 0.03)
    m.slab(-1.3, 1.3, -1.15, 1.15, 2.86, 3.0, "steel_dark", 0.05)


def landing():
    """The roof of the pump house: flat, lit and clear, with a low wall you can clear on the way in."""
    m = Mesh("landing", seed=7)
    x0, x1, y0, y1 = -8.0, 6.5, 25.0, 46.0
    base = WATER
    h = ROOF
    # Two tall works floors with arched windows under the roof, then brick down to the quay.
    m.at(place(x0, y0, h - 6.6))
    parts.facade(m, x1 - x0, 1, "bath", bays=5, h=6.6)
    m.at(place(x0, y0, h - 6.6 - 9.6))
    parts.facade(m, x1 - x0, 3, "brick", bays=5)
    for x, rz, y in ((x0, -math.pi / 2, y1), (x1, math.pi / 2, y0)):
        m.at(place(x, y, h - 6.6, rz=rz))
        parts.facade(m, y1 - y0, 1, "bath", bays=7, h=6.6)
        m.at(place(x, y, h - 16.2, rz=rz))
        parts.facade(m, y1 - y0, 3, "brick", bays=7)
    m.at()
    m.slab(x0 + 0.02, x1 - 0.02, y0 + 0.45, y1, base - 4, h - 16.2, "brick")
    m.slab(x0, x1, y0, y0 + 0.5, base - 4, h - 16.2, "brick")
    m.slab(x0 - 0.35, x1 + 0.35, y0 - 0.35, y1 + 0.35, h - 0.45, h - 0.02, "stone", 0.05)
    m.slab(x0, x1, y0, y1, h - 0.02, h, "paving_wet")
    parts.parapet(m, [(x0, y0, h), (x1, y0, h)], 0.55, 0.4, "brick", "stone")
    parts.parapet(m, [(x0, y1, h), (x0, y0, h)], 0.9, 0.4, "brick", "stone")
    parts.parapet(m, [(x1, y0, h), (x1, y1, h)], 0.9, 0.4, "brick", "stone")
    parts.parapet(m, [(x1, y1, h), (x0, y1, h)], 0.9, 0.4, "brick", "stone")
    # The stair house at the back, with its lamp on.
    m.at(place(-1.6, y1 - 4.2, h))
    m.slab(-1.9, 1.9, 0.02, 3.4, 0, 2.9, "brick", 0.02)
    parts.door(m, 0.5, 0, 0)
    m.slab(-2.15, 2.15, -0.5, 3.6, 2.9, 3.1, "stone", 0.03)
    m.at()
    for x, y in ((x0 + 0.9, y0 + 7), (x1 - 0.9, y0 + 7), (x0 + 0.9, y1 - 1.5), (x1 - 0.9, y1 - 1.5)):
        parts.street_lamp(m, x, y, h, 3.0, rz=0 if x < 0 else math.pi)
    # A skylight over the pumps, clear of the way in.
    m.at(place(x1 - 4.4, y0 + 9.5, h))
    m.slab(0, 2.6, 0, 6, 0, 0.45, "stone", 0.03)
    for s in (0, 1):
        p = [(1.3, 0, 1.35), (1.3, 6, 1.35), (0 if s else 2.6, 6, 0.45), (0 if s else 2.6, 0, 0.45)]
        m.add(p, [(0, 1, 2, 3) if s else (3, 2, 1, 0)], "window_lit", uv=[(0.3, 0.8), (0.7, 0.8), (0.7, 0.3), (0.3, 0.3)])
        for k in range(8):
            y = 6 * k / 7
            m.beam((1.3, y, 1.38), (0 if s else 2.6, y, 0.48), 0.05, 0.05, "frame")
    m.beam((1.3, 0, 1.38), (1.3, 6, 1.38), 0.08, 0.08, "frame")
    m.at()
    parts.chimney(m, x0 + 2.2, y1 - 2.6, h, 5.5, 0.6)
    m.build()

    # The main runs beside the roof on trestles and feeds the boiler house beyond.
    p = Mesh("mains", seed=8)
    z = 31.0
    pts = rounded([(4.5, -16, 28), (8.9, 6, 32.0), (8.9, 58.5, 32.0)], 9.0, 12)
    t = Track(pts)
    parts.main(p, pts, 1.35, [*np.arange(10, t.length - 3, 5.2), t.length - 0.75])
    pts = rounded([(-7.6, 38, z - 1.2), (-11.4, 38, z - 1.2), (-11.4, 38, WATER - 2)], 2.6, 12)
    parts.main(p, pts, 1.2, [0.7, *np.arange(6, 40, 5.0)])
    # Trestles carry the level run.
    for s in np.arange(14.0, t.length - 4, 12.0):
        q = t.at(s)
        gz = float(ground(np.array(q[0]), np.array(q[1])))
        for k in (-1, 1):
            p.beam((q[0] + k * 1.2, q[1], q[2] - 1.0), (q[0] + k * 2.6, q[1], gz), 0.35, 0.35, "steel_dark", 0.02, up=(0, 1, 0))
        p.slab(q[0] - 1.9, q[0] + 1.9, q[1] - 0.25, q[1] + 0.25, q[2] - 1.75, q[2] - 1.3, "steel_dark", 0.02)
        for zz in np.arange(gz + 6, q[2] - 4, 7.0):
            f = (q[2] - zz) / (q[2] - gz)
            p.beam((q[0] - 1.2 - 1.4 * f, q[1], zz), (q[0] + 1.2 + 1.4 * f, q[1], zz), 0.2, 0.2, "steel_dark")
    p.at(place(2.0, 58, 16))
    parts.facade(p, 18, 3, "bath", bays=5, h=7.0)
    p.at(place(2.0, 72, 16, rz=-math.pi / 2))
    parts.facade(p, 14, 3, "bath", bays=4, h=7.0)
    p.at()
    p.slab(2.05, 20, 58.5, 72, WATER - 4, 36.8, "brick")
    p.slab(1.7, 20.3, 57.7, 72.3, 36.8, 37.4, "stone", 0.05)
    p.slab(2, 20, 58, 58.6, WATER - 4, 16, "brick")
    for x in (6.0, 15.0):
        parts.chimney(p, x, 66, 37.4, 9, 1.0)
    p.build()


def gorge():
    land.water(WATER)
    land.terrain("left", left, -420, 0, -60, 900, 12, "rock")
    land.terrain("right", right, 30, 620, -60, 900, 12, "rock")
    keep = lambda x, y: left(np.array(x), np.array(y)) > WATER and not (-30 < x and y < 60)
    land.quarter("city_left", left, land.scatter(520, -330, -14, 40, 780, 13, 5, keep), "far_stone", floors=(2, 5), steps=3, seed=3, green=0.2, face=lambda x, y: math.pi / 2)
    keep = lambda x, y: right(np.array(x), np.array(y)) > WATER
    land.quarter("city_right", right, land.scatter(420, 60, 520, 60, 820, 14, 6, keep), "far_stone", floors=(1, 3), seed=9, steps=3, face=lambda x, y: -math.pi / 2)
    land.ridge("shore", 1500, -900, 2600, 130, 4, base=WATER, depth=500)
    land.ridge("shore2", 2600, -2400, 4200, 260, 11, base=WATER)
    b = Mesh("bridges", seed=4)
    for pts, n, z in (([(-40, 92, 12), (20, 100, 12), (100, 96, 12)], 5, 0), ([(-60, 150, 26), (10, 170, 24), (120, 178, 20)], 6, 0), ([(-70, 260, 14), (30, 250, 12), (160, 270, 10)], 7, 0), ([(-90, 390, 30), (60, 380, 24), (200, 400, 18)], 8, 0)):
        t = Track(catmull(pts, 12))
        parts.viaduct(b, t, list(np.linspace(0, t.length, n + 1)), lambda x, y: max(WATER - 4, float(ground(np.array(x), np.array(y)))), "arch", width=5, rise=9, rail=False, lamps=10)
    b.build()
    for x, y, z, r in ((-78, 330, 74, 24), (-40, 395, 66, 26), (-128, 300, 92, 26), (-8, 470, 52, 24)):
        f = Mesh("fan_far")
        parts.solar_fan(f, radius=r, mast=20, tilt=40, petals=8, rings=7, panes=3)
        f.slab(-10, 10, -10, 10, -60, 0, "far_stone")
        f.build(place(x, y, z, rz=0.3))
        if not look.clay:
            air.lamp((x, y - 5, z + 25), 60000, (1, 0.62, 0.28), 1.0, glossy=False)


def arm(eye):
    """Pim's right arm. Shoulder and wrist are where the game puts them; the line runs from the reel to the crane."""
    inv = np.array(eye.matrix_world.inverted())
    c = inv[:3, :3] @ HOOK + inv[:3, 3]
    target = vec(c[0], -c[2], c[1])
    shoulder, wrist = vec(0.25, -0.02, -0.25), vec(0.185, 0.43, -0.095)
    point = unit(target - wrist)
    toward = -wrist
    rig, new, view = hand.right_arm(eye, shoulder, wrist, point, toward + vec(0.02, 0, 0.03), pole=(0.9, 0.1, -0.5), curl=0.92)
    hand.express(whoa=0.85, grin=0.25, raise_=0.5, angry=-1.2, wide=1.0, look_at=(-24, 6))
    # The line leaves the brass throat of the reel.
    import bpy

    bpy.context.view_layer.update()
    m = rig.matrix_world @ rig.pose.bones["hand"].matrix
    start = m @ __import__("mathutils").Vector((0, 0.13, -0.031))
    a = np.array(start)
    k = Mesh("line")
    d = HOOK - a
    sag = np.array([a + d * t - vec(0, 0, 0.12 * 4 * t * (1 - t)) for t in np.linspace(0, 1, 24)])
    k.tube(sag, 0.0085, "rope", 10)
    k.build()
