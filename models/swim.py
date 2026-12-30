# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2"]
# ///
"""Makes the strokes of the swimmers in the baths and adds them to the clips in `person-moves.glb`: `uv run models/swim.py`.

Height 0 in these clips is the surface of the water. +Y is forward, so a swimmer on their front has the head at +Y and the belly down.
Poses are told as if the body stood upright: X is to the right, Y toward the belly and Z toward the head."""

import math
from bisect import bisect_right

import bpy
from cast import FPS, HERE, Cast
from mathutils import Matrix, Quaternion, Vector

TAU = 2 * math.pi


def ease(keys, p):
    """The value at a moment of a round of keys, on a smooth curve through them."""
    p %= 1
    times = [k[0] for k in keys]
    i = bisect_right(times, p) - 1
    spot = lambda n: (times[n % len(keys)] + n // len(keys), keys[n % len(keys)][1:])
    (t0, a), (t1, b), (t2, c), (t3, d) = (spot(i + n) for n in (-1, 0, 1, 2))
    u, long = (p - t1) / (t2 - t1), t2 - t1
    out = []
    for w, x, y, z in zip(a, b, c, d):
        m0, m1 = (y - w) / (t2 - t0) * long, (z - x) / (t3 - t1) * long
        out.append((2 * u**3 - 3 * u**2 + 1) * x + (u**3 - 2 * u**2 + u) * m0 + (3 * u**2 - 2 * u**3) * y + (u**3 - u**2) * m1)
    return out


def arm(c, side, keys, p, thumb=8):
    """Moves a hand along keys: where it is from the shoulder, in arm lengths out, toward the belly and toward the head, then the elbow, the fingers and the palm."""
    s = 1 if side == "R" else -1
    shoulder = c.rest[f"{side}_Upperarm"]
    long = sum((c.rest[f"{side}_{b}"] - c.rest[f"{side}_{a}"]).length for a, b in (("Upperarm", "Forearm"), ("Forearm", "Hand")))
    v = ease(keys, p)
    hand, elbow, fingers, palm = (Vector((v[i] * s, v[i + 1], v[i + 2])) for i in (0, 3, 6, 9))
    c.reach(side, shoulder + hand * long * 0.985, elbow, fingers, palm, curl=(6, 10, 8), thumb=thumb)


def leg(c, side, flex, knee, out, turn, foot):
    s = 1 if side == "R" else -1
    c.lean(f"{side}_Thigh", yaw=turn * s, pitch=flex, roll=-out * s)
    c.lean(f"{side}_Calf", pitch=-knee)
    c.lean(f"{side}_Foot", pitch=-foot)


# ------------------------------------------------------------------ freestyle
#          out   belly  head    elbow            fingers          palm
CRAWL = [
    (0.00, -0.02, 0.05, 1.00, 0.6, -0.6, 0.0, 0.0, 0.10, 1.0, 0.0, 1.0, 0.0),
    (0.14, 0.05, 0.28, 0.92, 0.8, -0.4, 0.3, 0.0, 0.50, 0.9, 0.0, 0.9, -0.5),
    (0.28, 0.14, 0.72, 0.42, 1.0, -0.2, 0.4, -0.2, 1.00, 0.1, 0.0, 0.0, -1.0),
    (0.40, -0.05, 0.78, -0.15, 1.0, -0.2, 0.1, -0.2, 1.00, 0.0, 0.0, 0.0, -1.0),
    (0.53, 0.10, 0.22, -0.92, 0.7, -0.7, 0.0, 0.0, 0.60, -0.8, 0.0, -0.4, -1.0),
    (0.62, 0.28, -0.22, -0.80, 0.8, -0.8, 0.1, 0.0, 0.30, -1.0, -0.8, 0.0, -0.5),
    (0.76, 0.50, -0.42, 0.02, 0.5, -1.0, 0.0, 0.0, 0.80, 0.3, -0.7, 0.0, -0.8),
    (0.89, 0.22, -0.18, 0.74, 0.6, -1.0, 0.0, 0.0, 0.40, 0.9, -0.2, 0.8, -0.5),
]


def crawl(c, p):
    # The right arm swings forward while the right side is up, and the face turns that way for air.
    up = math.cos(TAU * (p - 0.77))
    c.lean("Pelvis", yaw=-14 * up)
    c.lean("Waist", yaw=-14 * up)
    c.lean("Spine01", yaw=-9 * up)
    c.lean("Spine02", yaw=-8 * up, pitch=4)
    air = math.exp(-(((p - 0.72 + 0.5) % 1 - 0.5) / 0.13) ** 2)
    c.lean("NeckTwist01", pitch=9)
    c.lean("Head", yaw=26 * up - 62 * air, pitch=9)
    arm(c, "R", CRAWL, p)
    arm(c, "L", CRAWL, p + 0.5)
    for side, shift in (("R", 0.0), ("L", 0.5)):
        beat = TAU * (3 * p + shift)
        leg(c, side, 3 + 13 * math.sin(beat), 16 - 13 * math.sin(beat - 0.9), 2, -4, 52)
    return Vector((0, 0, -0.10 + 0.012 * math.cos(2 * TAU * p)))


# ------------------------------------------------------------------ breaststroke
BREAST = [
    (0.00, -0.24, 0.10, 0.97, 1.0, -0.2, 0.0, 0.1, 0.10, 1.0, 0.0, 1.0, 0.0),
    (0.12, 0.02, 0.16, 0.95, 1.0, -0.2, 0.0, 0.4, 0.20, 1.0, 0.5, 0.8, 0.0),
    (0.26, 0.60, 0.36, 0.62, 0.8, -0.5, 0.4, 0.6, 0.60, 0.7, 0.4, 0.4, -0.8),
    (0.37, 0.42, 0.60, 0.22, 1.0, -0.3, 0.1, 0.0, 0.80, 0.6, -0.5, 0.2, -0.8),
    (0.46, -0.18, 0.50, 0.26, 0.9, 0.2, -0.5, -0.2, 0.20, 1.0, -0.7, 0.7, 0.0),
    (0.57, -0.26, 0.24, 0.70, 0.9, 0.2, -0.4, 0.0, 0.05, 1.0, -0.3, 1.0, 0.0),
    (0.70, -0.25, 0.10, 0.97, 1.0, 0.0, 0.0, 0.1, 0.05, 1.0, 0.0, 1.0, 0.0),
]
#        thigh  knee  out  turned  foot
FROG = [
    (0.00, 0, 4, 1, 0, 55),
    (0.32, 2, 8, 2, 0, 50),
    (0.44, 22, 78, 12, 8, 20),
    (0.53, 42, 122, 20, 20, -10),
    (0.61, 30, 72, 34, 22, -8),
    (0.69, 6, 14, 18, 6, 30),
    (0.77, 0, 4, 3, 0, 52),
]


def breaststroke(c, p):
    # She keeps her chin up all the way, and rises most as the hands come in.
    rise = math.exp(-(((p - 0.44 + 0.5) % 1 - 0.5) / 0.12) ** 2)
    c.lean("Waist", pitch=5 + 9 * rise)
    c.lean("Spine01", pitch=4 + 8 * rise)
    c.lean("Spine02", pitch=3 + 6 * rise)
    c.lean("NeckTwist01", pitch=16)
    c.lean("NeckTwist02", pitch=10)
    c.lean("Head", pitch=18 - 8 * rise)
    arm(c, "R", BREAST, p)
    arm(c, "L", BREAST, p)
    for side in "RL":
        leg(c, side, *ease(FROG, p))
    # The kick drives the body on, and it slows while the legs are drawn up.
    return Vector((0, 0.09 * math.sin(TAU * (p - 0.7)), -0.14 + 0.03 * rise))


# ------------------------------------------------------------------ at rest by the wall
def hold(c, p):
    """The left hand hangs on the rim, 0.57 above the water and 0.36 to the left. The right one sculls, and the legs tread."""
    slow = math.sin(TAU * p)
    c.lean("Pelvis", roll=4 + 1.5 * slow)
    c.lean("Waist", yaw=-8, roll=3)
    c.lean("Spine02", yaw=-8, roll=2)
    c.lean("L_Clavicle", roll=16)
    c.lean("Head", yaw=-14 + 10 * math.sin(TAU * p + 1), pitch=2 + 2 * slow)
    # The rim stays where it is while the body sways.
    back = c.turn["Spine02"].inverted()
    wrist = Vector((-0.345, 0.12, 0.475))
    spot = back @ (wrist - c.at["Spine02"]) + c.rest["Spine02"]
    c.reach("L", spot, back @ Vector((-0.2, 0.9, -0.5)), back @ Vector((-0.16, 0.05, 1)), back @ Vector((-1, 0, -0.1)), curl=(38, 42, 24), thumb=14)
    wave = TAU * 2 * p
    c.reach("R", c.rest["R_Upperarm"] + Vector((0.27 + 0.10 * math.sin(wave), 0.24 + 0.05 * math.cos(wave), -0.22)), (0.5, -0.8, -0.5), (0.35, 0.9, -0.1), (0.3 * math.cos(wave), 0, -1), curl=(8, 12, 8), thumb=8)
    for side, shift in (("R", 0.0), ("L", 0.5)):
        beat = TAU * (2 * p + shift)
        leg(c, side, 16 + 15 * math.sin(beat), 26 - 18 * math.sin(beat - 1.1), 4, 4, 34)
    return Vector((0, 0, -0.5 + 0.012 * slow))


PRONE = Matrix.Rotation(math.radians(-85), 4, "X").to_quaternion()
#        clip            who it is made for  how    frames  meters forward  how the body lies
CLIPS = [("crawl", "rigger", crawl, 26, 2.3, PRONE), ("breaststroke", "driver", breaststroke, 34, 2.0, PRONE), ("hold", "boilerman", hold, 60, 0.0, Quaternion())]


def frames_of(who, pose, count, travel, lie):
    """How every bone turns away from its rest, and where the hips are for a rig one meter high at the hips. The last frame is the first one, further on."""
    c = Cast(who, [])
    frames = []
    for number in range(count + 1):
        p = number / count
        c.turn = {b.name: lie.copy() for b in c.bones}
        c.hips = Vector((0, 0, -0.5 if pose is hold else 0))
        c.settle()
        hips = pose(c, p % 1) + Vector((0, travel * p, 0))
        frames.append(({name: turn.copy() for name, turn in c.turn.items()}, hips / c.rest["Hip"].z))
    return frames


if __name__ == "__main__":
    made = {}
    for clip, who, *how in CLIPS:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        made[clip] = frames_of(who, *how)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS
    everyone = Cast("moves", [])
    for clip, frames in made.items():
        if clip in bpy.data.actions:
            bpy.data.actions.remove(bpy.data.actions[clip])
        everyone.frames = frames
        everyone.act(lambda c: None, clip)
    file = HERE / "person-moves.glb"
    bpy.ops.object.select_all(action="DESELECT")
    everyone.rig.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(file), export_format="GLB", use_selection=True, export_yup=True, export_def_bones=False, export_animation_mode="ACTIONS", export_force_sampling=True, export_optimize_animation_size=True)
    print(f"{file.name} {file.stat().st_size // 1024} kB", {a.name: tuple(a.frame_range) for a in bpy.data.actions})
