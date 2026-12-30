# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2"]
# ///
"""Poses the named people as in `concepts/characters.webp`, and gives them what they carry: `uv run models/cast.py [name]…`.

Reads `person-<name>.glb` and the clip `standing_relax` in `person-moves.glb`. Writes `cast-<name>.glb`, with the rig, the clip
`stand` and the gear bound to the bones. +Y is forward, so the left side of a person is at -X."""

import math
import sys
from pathlib import Path

import bpy
from kit import Part, bezier, rounded_path
from mathutils import Matrix, Quaternion, Vector

HERE = Path(__file__).parent
FPS = 12
FINGERS = ("Index", "Mid", "Ring", "Pinky")


def load(name):
    bpy.ops.import_scene.gltf(filepath=str(HERE / f"{name}.glb"))
    return next(o for o in bpy.context.selected_objects if o.type == "ARMATURE")


def turn_of(matrix):
    return matrix.to_quaternion().normalized()


def relaxed():
    """How far every bone turns away from its rest in each frame of the clip, and where the hips are for a rig one meter high at the hips."""
    rig = load("person-moves")
    action = bpy.data.actions["standing_relax"]
    rig.animation_data_create().action = action
    rig.animation_data.action_slot = action.slots[0]
    rest = {b.name: turn_of(rig.matrix_world @ b.matrix_local) for b in rig.data.bones}
    high = (rig.matrix_world @ rig.data.bones["Hip"].head_local).z
    frames = []
    for frame in range(round(action.frame_range[0]), round(action.frame_range[1])):
        bpy.context.scene.frame_set(frame)
        posed = {b.name: rig.matrix_world @ b.matrix for b in rig.pose.bones}
        frames.append(({name: turn_of(m) @ rest[name].inverted() for name, m in posed.items()}, posed["Hip"].translation / high))
    return frames


def frame(along, toward):
    """A turn whose X axis runs along one way, and whose Y axis leans toward another."""
    x = along.normalized()
    y = (toward - x * toward.dot(x)).normalized()
    return Matrix((x, y, x.cross(y))).transposed().to_quaternion()


class Cast:
    """One person: their rig, where the bones rest, and the pose in the frame at hand."""

    def __init__(self, name, frames):
        self.name = name
        self.rig = load(f"person-{name}")
        self.world = self.rig.matrix_world.copy()
        self.bones = list(self.rig.data.bones)
        self.rest = {b.name: self.world @ b.head_local for b in self.bones}
        self.up = {b.name: b.parent and b.parent.name for b in self.bones}
        self.frames = frames
        self.parts = []

    # -------------------------------------------------------------- posing
    def settle(self):
        """Works out where every bone is from how it is turned. Parents come before their children."""
        self.at = {}
        for bone in self.bones:
            name, above = bone.name, self.up[bone.name]
            if name == "Hip" or above not in self.at:
                self.at[name] = self.hips.copy()
            else:
                self.at[name] = self.at[above] + self.turn[above] @ (self.rest[name] - self.rest[above])

    def of(self, bone, spot):
        """Where something is that sat at `spot` on a bone at rest."""
        return self.at[bone] + self.turn[bone] @ (Vector(spot) - self.rest[bone])

    def lean(self, bone, yaw=0, pitch=0, roll=0):
        """Turns a bone and all it carries: to the person's left, up, and over to their right, in degrees."""
        turn = Matrix.Rotation(math.radians(yaw), 4, "Z") @ Matrix.Rotation(math.radians(pitch), 4, "X") @ Matrix.Rotation(math.radians(roll), 4, "Y")
        base = self.turn[self.up[bone]]
        extra = base @ turn.to_quaternion() @ base.inverted()
        carried = {bone}
        for b in self.bones:
            if self.up[b.name] in carried:
                carried.add(b.name)
        for name in carried:
            self.turn[name] = extra @ self.turn[name]
        self.settle()

    def reach(self, side, hand, elbow, fingers, palm, on="Spine02", curl=(20, 25, 15), thumb=0):
        """Puts a hand somewhere on another bone, given as if that bone were at rest. The elbow points the way it is told."""
        upper, fore, wrist = (f"{side}_{part}" for part in ("Upperarm", "Forearm", "Hand"))
        carrier = self.turn[on]
        start, goal = self.at[upper], self.of(on, hand)
        a, b = (self.rest[fore] - self.rest[upper]).length, (self.rest[wrist] - self.rest[fore]).length
        way = goal - start
        far = min(way.length, (a + b) * 0.995)
        if way.length > far + 1e-3:
            print(f"{self.name}: {side} hand falls {way.length - far:.3f} m short")
        way.normalize()
        pole = carrier @ Vector(elbow)
        pole = (pole - way * pole.dot(way)).normalized()
        k = (a * a - b * b + far * far) / (2 * far)
        joint = start + way * k + pole * math.sqrt(max(0, a * a - k * k))
        goal = start + way * far
        hinge = (joint - start).cross(goal - joint)
        rest_a, rest_b = self.rest[fore] - self.rest[upper], self.rest[wrist] - self.rest[fore]
        rest_hinge = rest_a.cross(rest_b)
        turn_a = frame(joint - start, hinge) @ frame(rest_a, rest_hinge).inverted()
        turn_b = frame(goal - joint, hinge) @ frame(rest_b, rest_hinge).inverted()

        rest_fingers = self.rest[f"{side}_Mid1"] - self.rest[wrist]
        rest_palm = (self.rest[f"{side}_Index1"] - self.rest[f"{side}_Pinky1"]).cross(rest_fingers) * (1 if side == "R" else -1)
        point, face = carrier @ Vector(fingers), carrier @ Vector(palm)
        turn_hand = frame(point, face) @ frame(rest_fingers, rest_palm).inverted()

        # The whole arm takes its share of how the hand is rolled, or the wrist would be wrung thin.
        roll = turn_hand @ turn_b.inverted()
        axis = (goal - joint).normalized()
        twist = 2 * math.atan2(Vector((roll.x, roll.y, roll.z)).dot(axis), roll.w)
        twist = math.remainder(twist, 2 * math.pi)
        sleeve = (joint - start).normalized()
        for name, share in (("", 0), ("Twist01", 0.1), ("Twist02", 0.2)):
            self.turn[f"{upper}{name}"] = Quaternion(sleeve, twist * share) @ turn_a
        for name, share in (("", 0.4), ("Twist01", 0.68), ("Twist02", 0.92)):
            self.turn[f"{fore}{name}"] = Quaternion(axis, twist * share) @ turn_b
        self.turn[f"{side}_ElbowShareBone"] = self.turn[f"{upper}Twist02"].slerp(self.turn[fore], 0.5)
        self.turn[wrist] = turn_hand
        face = (face - point.normalized() * face.dot(point.normalized())).normalized()
        fold = point.cross(face).normalized()
        for finger in FINGERS:
            bent = 0
            for i, angle in enumerate(curl):
                bent += angle
                self.turn[f"{side}_{finger}{i + 1}"] = Quaternion(fold, math.radians(bent)) @ turn_hand
        for i in range(3):
            self.turn[f"{side}_Thumb{i + 1}"] = Quaternion(point.normalized(), math.radians(thumb * (1 if side == "R" else -1))) @ turn_hand
        self.settle()

    def act(self, pose, clip="stand"):
        """Records the pose of every frame as a clip. The last frame is where the first one starts again."""
        rig, inverse = self.rig, turn_of(self.world).inverted()
        rig.animation_data_create().action = bpy.data.actions.new(clip)
        local = {b.name: b.matrix_local.to_quaternion() for b in self.bones}
        for number, (turns, hips) in enumerate(self.frames):
            self.turn = {name: turn.copy() for name, turn in turns.items()}
            self.hips = hips * self.rest["Hip"].z
            self.settle()
            pose(self)
            if number == 0:
                self.first = (dict(self.turn), dict(self.at))
            armature = {name: inverse @ turn @ inverse.inverted() @ local[name] for name, turn in self.turn.items()}
            for bone in rig.pose.bones:
                above = bone.parent and bone.parent.name
                rest = local[above].inverted() @ local[bone.name] if above else local[bone.name]
                bone.rotation_mode = "QUATERNION"
                now = rest.inverted() @ (armature[above].inverted() if above else Quaternion()) @ armature[bone.name]
                if number and now.dot(bone.rotation_quaternion) < 0:
                    now.negate()
                bone.rotation_quaternion = now
                bone.keyframe_insert("rotation_quaternion", frame=number)
                if bone.name == "BoneRoot":
                    # The hips lie a hair away from the root, and it carries them.
                    shift = self.at["Hip"] - self.rest["Hip"] - self.turn["BoneRoot"] @ (self.rest["Hip"] - self.rest["BoneRoot"]) + (self.rest["Hip"] - self.rest["BoneRoot"])
                    bone.location = local[bone.name].inverted() @ (self.world.to_3x3().inverted() @ shift)
                    bone.keyframe_insert("location", frame=number)
        self.turn, self.at = self.first

    # -------------------------------------------------------------- gear
    def part(self, bone, other=None):
        """Something to build around the first pose. It follows one bone, or runs from one to another along its length."""
        part = Part(f"gear-{len(self.parts)}")
        self.parts.append((part, bone, other or bone))
        return part

    def cord(self, bone, other, path, radius, mat, sides=7):
        self.part(bone, other).tube(path, radius, mat, sides=sides)

    def bind(self):
        """Moves the gear back to where it is at rest, and binds it to the rig."""
        def matrix(bone):
            return Matrix.Translation(self.at[bone]) @ self.turn[bone].to_matrix().to_4x4() @ Matrix.Translation(-self.rest[bone])

        made = []
        for part, bone, other in self.parts:
            obj = part.build()
            layer = obj.data.uv_layers[0].data
            long = {}
            for loop in obj.data.loops:
                long[loop.vertex_index] = layer[loop.index].uv.y
            most = max(long.values()) or 1
            groups = {name: obj.vertex_groups.new(name=name) for name in dict.fromkeys((bone, other))}
            a, b = matrix(bone), matrix(other)
            for vertex in obj.data.vertices:
                share = 0 if bone == other else long.get(vertex.index, 0) / most
                vertex.co = (a * (1 - share) + b * share).inverted() @ vertex.co
                if share < 1:
                    groups[bone].add([vertex.index], 1 - share, "ADD")
                if share > 0:
                    groups[other].add([vertex.index], share, "ADD")
            made.append(obj)
        bpy.ops.object.select_all(action="DESELECT")
        for obj in made:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = made[0]
        bpy.ops.object.join()
        gear = bpy.context.view_layer.objects.active
        gear.name = gear.data.name = "gear"
        gear.data.transform(self.world.inverted())
        gear.parent = self.rig
        gear.modifiers.new("rig", "ARMATURE").object = self.rig
        return gear

    def save(self):
        gear = self.bind()
        for action in [a for a in bpy.data.actions if a.name != "stand"]:
            bpy.data.actions.remove(action)
        bpy.ops.object.select_all(action="DESELECT")
        self.rig.select_set(True)
        gear.select_set(True)
        file = HERE / f"cast-{self.name}.glb"
        bpy.ops.export_scene.gltf(filepath=str(file), export_format="GLB", use_selection=True, export_yup=True, export_image_format="NONE", export_def_bones=False, export_animation_mode="ACTIONS", export_force_sampling=True, export_optimize_animation_size=True)
        print(f"{file.name} {file.stat().st_size // 1024} kB, {len(gear.data.polygons)} faces")


def spiral(path, radius, turns, start=0.0, steps=60):
    """A path that winds around another. `radius` goes from the first to the last."""
    points = [Vector(p) for p in path]
    lengths = [0.0]
    for a, b in zip(points, points[1:]):
        lengths.append(lengths[-1] + (b - a).length)
    side, out = None, []
    for i in range(steps + 1):
        t = i / steps
        want = t * lengths[-1]
        n = next(j for j in range(1, len(points)) if want <= lengths[j] + 1e-9)
        k = (want - lengths[n - 1]) / (lengths[n] - lengths[n - 1])
        spot, way = points[n - 1].lerp(points[n], k), (points[n] - points[n - 1]).normalized()
        side = side or way.orthogonal()
        side = (side - way * side.dot(way)).normalized()
        a = start + 2 * math.pi * turns * t
        out.append(spot + (side * math.cos(a) + way.cross(side) * math.sin(a)) * (radius[0] + (radius[1] - radius[0]) * t))
    return out


# ------------------------------------------------------------------ Ama Rask, who listens for leaks
def ama_pose(c):
    head, hip = c.rest["Head"], c.rest["Pelvis"]
    c.lean("Spine02", yaw=6, roll=4)
    c.lean("Head", yaw=-10, pitch=12, roll=-10)
    c.reach("R", head + Vector((0.2, 0.05, -0.08)), (0.35, 0.3, -1), (-0.35, 0.05, 1), (-1, 0.1, -0.2), on="Head", curl=(35, 40, 25), thumb=10)
    c.reach("L", hip + Vector((-0.2, -0.01, 0.11)), (-1, -0.45, 0.1), (0.4, 0.75, -0.6), (0.85, -0.45, 0.1), on="Pelvis", curl=(10, 15, 10))


def ama_gear(c):
    head, hip = c.rest["Head"], c.rest["Pelvis"]
    ear = c.of("Head", head + Vector((0.088, 0.02, 0.055)))
    out = (c.turn["Head"] @ Vector((1, 0.12, 0.1))).normalized()
    cup = c.part("Head")
    cup.tube([ear, ear + out * 0.006, ear + out * 0.02, ear + out * 0.034, ear + out * 0.055, ear + out * 0.085], [0.066, 0.072, 0.064, 0.026, 0.015, 0.012], "polished", 24)
    cup.tube([ear + out * 0.036, ear + out * 0.042], 0.024, "brass", 16)
    side = c.of("Pelvis", hip + Vector((0.085, 0.07, 0.095)))
    end = ear + out * 0.08
    c.cord("Head", "Pelvis", bezier(end, end + Vector((0.06, 0.12, -0.16)), side + Vector((0.09, 0.26, 0.26)), side, 24), 0.007, "rope")
    # The hook hangs from the belt in front of the left hip, and the rope beside it.
    ring = c.of("Pelvis", hip + Vector((-0.075, 0.13, 0.05)))
    hook = c.part("Pelvis")
    down = Vector((0, 0.1, -1)).normalized()
    hook.tube([ring + Vector((0.016 * math.cos(a), 0, 0.022 * math.sin(a))) for a in [i * math.pi / 8 for i in range(17)]], 0.004, "polished", 6)
    shank = ring + down * 0.02
    hook.tube([shank, shank + down * 0.2], [0.008, 0.01], "polished", 8)
    foot = shank + down * 0.2
    for i in range(3):
        a = i * 2 * math.pi / 3 + 0.5
        way = Vector((math.cos(a), math.sin(a) * 0.55, 0))
        hook.tube([foot - down * 0.01, foot + down * 0.03 + way * 0.02, foot + down * 0.035 + way * 0.05, foot + down * 0.005 + way * 0.075, foot - down * 0.03 + way * 0.08], [0.009, 0.009, 0.008, 0.006, 0.002], "polished", 7)
    knot = c.of("Pelvis", hip + Vector((-0.17, 0.12, 0.02)))
    rope = c.part("Pelvis")
    for i in range(6):
        wide, long = 0.05 + 0.006 * (i % 3), 0.115 + 0.011 * i
        rope.tube([knot + Vector((wide * math.sin(a) * 0.55 - 0.012 * (i % 2), 0.012 * (i - 2.5) + wide * math.sin(a) * 0.6, -long + long * math.cos(a))) for a in [j * math.pi / 9 for j in range(19)]], 0.0075, "rope", 6)
    rope.tube([knot + Vector((0.05, -0.055, 0.09)), knot + Vector((0.02, 0.02, 0.04)), knot + Vector((0, 0.01, -0.06))], 0.009, "rope", 6)
    rope.tube([knot + Vector((0.02 * math.cos(a), 0.035 * math.sin(a), -0.07)) for a in [j * math.pi / 6 for j in range(13)]], 0.012, "rope", 6)


# ------------------------------------------------------------------ Brother Halibut, who clears the canals with an eel
def halibut_pose(c):
    chest, hip = c.rest["Spine02"], c.rest["Pelvis"]
    c.lean("Spine02", yaw=-6, roll=-3)
    c.lean("Head", yaw=34, pitch=24, roll=8)
    c.reach("L", c.rest["L_Upperarm"] + Vector((-0.24, 0.17, 0.12)), (-0.6, 0.1, -1), (0.1, 0.05, 1), (0.9, 0.35, 0), curl=(80, 95, 60), thumb=35)
    c.reach("R", hip + Vector((0.345, -0.02, 0.1)), (1, -0.45, 0.1), (-0.25, 0.8, -0.55), (-0.9, -0.3, 0.1), on="Pelvis", curl=(20, 30, 20))


def halibut_gear(c):
    elbow, wrist = c.at["L_Forearm"], c.at["L_Hand"]
    way = (wrist - elbow).normalized()
    knuckles = c.at["L_Mid1"]
    # The eel winds up the glove, over the fist and out into the air.
    coil = spiral([elbow.lerp(wrist, 0.52), wrist, knuckles + way * 0.02], (0.1, 0.092), 1.75, 2.2, 40)
    top = coil[-1]
    rise = (coil[-1] - coil[-2]).normalized()
    neck = bezier(top, top + rise * 0.1, top + Vector((-0.03, 0.0, 0.16)), top + Vector((0.05, 0.02, 0.2)), 12)
    body = [*coil, *neck[1:]]
    # Rings of steel, each a little wider at its front edge.
    lengths = [0.0]
    for a, b in zip(body, body[1:]):
        lengths.append(lengths[-1] + (b - a).length)

    def along(d):
        n = next((j for j in range(1, len(body)) if d <= lengths[j]), len(body) - 1)
        k = (d - lengths[n - 1]) / (lengths[n] - lengths[n - 1])
        return body[n - 1].lerp(body[n], k)

    eel = c.part("L_Hand")
    lower = c.part("L_ForearmTwist02")
    count = 30
    for i in range(count):
        a, b = lengths[-1] * i / count, lengths[-1] * (i + 1.25) / count
        thick = 0.012 + 0.026 * min(1, i / 16)
        (lower if a < lengths[-1] * 0.3 else eel).tube([along(a), along((a + b) / 2), along(min(b, lengths[-1]))], [thick * 0.9, thick, thick * 1.08], "polished" if i % 4 else "steel", 12)
    tip, before = body[-1], body[-2]
    front = (tip - before).normalized()
    front = (front + Vector((0.8, 0.1, -0.1))).normalized()
    side = front.cross(Vector((0, 0, 1))).normalized()
    top_ = side.cross(front)
    for s, drop, long in ((1, 0.008, 0.17), (-1, -0.016, 0.13)):
        eel.tube([tip - front * 0.02, tip + front * 0.03 + top_ * drop, tip + front * long * 0.6 + top_ * drop * (2.2 if s < 0 else 1.2), tip + front * long + top_ * drop * (3 if s < 0 else 0.2)], [0.038, 0.044 if s > 0 else 0.032, 0.026 if s > 0 else 0.018, 0.007], "polished", 14)
    for s in (-1, 1):
        eel.blob(tip + front * 0.05 + side * s * 0.034 + top_ * 0.022, (0.011, 0.011, 0.011), "lamp", rings=8, sides=10)
        eel.tube([tip + front * 0.05 + side * s * 0.03 + top_ * 0.022, tip + front * 0.05 + side * s * 0.036 + top_ * 0.022], 0.015, "brass", 12)
    mouth = tip + front * 0.1 - top_ * 0.01
    eel.tube([mouth, mouth + front * 0.08, mouth + front * 0.12 - top_ * 0.012, mouth + front * 0.128 - top_ * 0.04, mouth + front * 0.105 - top_ * 0.058, mouth + front * 0.085 - top_ * 0.045], [0.006, 0.006, 0.006, 0.0055, 0.004, 0.0015], "polished", 7)


# ------------------------------------------------------------------ Oma Quill, who repairs chandeliers
def oma_pose(c):
    chest, hip = c.rest["Spine02"], c.rest["Pelvis"]
    c.lean("Spine02", yaw=-8)
    c.lean("Head", yaw=-10, pitch=30, roll=-3)
    c.reach("L", c.rest["L_Upperarm"] + Vector((-0.3, 0.27, -0.16)), (-0.5, -0.5, -0.8), (-0.5, 0.55, -0.7), (0.2, -0.6, -0.7), curl=(30, 40, 25), thumb=20)
    c.reach("R", c.rest["R_Upperarm"] + Vector((0.11, 0.09, -0.505)), (0.6, -0.7, 0), (0.05, 0.12, -1), (-1, 0.15, 0), curl=(12, 16, 10))


def oma_gear(c):
    chest, hip = c.rest["Spine02"], c.rest["Pelvis"]
    pinch = c.at["L_Index2"].lerp(c.at["L_Thumb3"], 0.5)
    # The plumb line: eight sides of cut glass in a thin frame.
    crystal = c.part("L_Hand")
    low = pinch + Vector((0, 0, -0.36))
    crystal.tube([pinch + Vector((0, 0, 0.01)), low], 0.0035, "brass", 6)
    crystal.tube([low, low + Vector((0, 0, -0.03))], [0.01, 0.013], "brass", 8)
    rings = [(low + Vector((0, 0, -0.03)), 0.012), (low + Vector((0, 0, -0.12)), 0.05), (low + Vector((0, 0, -0.32)), 0.001)]
    crystal.tube([spot for spot, _ in rings], [wide for _, wide in rings], "crystal", 6, smooth=False)
    for i in range(6):
        a = i * math.pi / 3
        edge = [spot + Vector((math.cos(a), math.sin(a), 0)) * wide for spot, wide in rings]
        crystal.tube(edge, 0.0022, "brass", 4)
    # Cut glass on the knuckles of the other hand.
    jewels = c.part("R_Hand")
    away = (c.at["R_Hand"] - c.of("R_Hand", c.rest["R_Hand"] + (c.rest["R_Index1"] - c.rest["R_Pinky1"]).cross(c.rest["R_Mid1"] - c.rest["R_Hand"]))).normalized()
    for finger in FINGERS:
        spot = c.at[f"R_{finger}1"] + away * 0.017
        way = (c.at[f"R_{finger}2"] - c.at[f"R_{finger}1"]).normalized()
        jewels.tube([spot - way * 0.016, spot, spot + way * 0.022], [0.001, 0.008, 0.001], "crystal", 4, smooth=False)
    side = c.of("Pelvis", hip + Vector((-0.095, 0.075, 0.12)))
    c.cord("L_Hand", "Pelvis", bezier(pinch, pinch + Vector((0.05, -0.02, -0.12)), side + Vector((-0.14, 0.12, -0.36)), side, 20), 0.005, "rope")
    # A pack with two jointed arms, each with lamps like bellflowers.
    back = c.of("Spine02", chest + Vector((0.0, -0.17, -0.04)))
    pack = c.part("Spine02")
    turn = c.turn["Spine02"]
    at = lambda x, y, z: back + turn @ Vector((x, y, z))
    pack.tube([at(-0.09, -0.02, 0), at(0.1, -0.02, 0)], 0.075, "brass", 16)
    for x in (-0.095, 0.105):
        pack.tube([at(x - 0.008, -0.02, 0), at(x + 0.008, -0.02, 0)], 0.085, "steel", 16)
    pack.box(tuple(at(0, 0.03, 0)), (0.2, 0.06, 0.2), "steel")
    arms = [
        [(0.1, -0.03, 0.03), (0.22, -0.06, 0.2), (0.36, -0.02, 0.27), (0.45, 0.04, 0.12)],
        [(0.1, -0.03, -0.02), (0.24, -0.08, 0.02), (0.34, -0.03, 0.1), (0.36, 0.05, -0.05)],
        [(0.08, -0.03, -0.05), (0.2, -0.09, -0.12), (0.26, -0.05, -0.27)],
    ]
    for n, arm in enumerate(arms):
        joints = [at(*spot) for spot in arm]
        for a, b in zip(joints, joints[1:]):
            across = (b - a).normalized().cross(Vector((0, 1, 0))).normalized() * 0.013
            for s in (-1, 1):
                pack.tube([a + across * s, b + across * s], 0.006, "brass", 7)
        for joint in joints:
            pack.tube([joint + Vector((0, -0.022, 0)), joint + Vector((0, 0.022, 0))], 0.021, "brass", 12)
        if n == 2:
            continue
        foot = joints[-1]
        bell = [(0, 0.012), (0.02, 0.018), (0.045, 0.034), (0.08, 0.04), (0.11, 0.06), (0.118, 0.07)]
        pack.tube([foot, foot + Vector((0, 0, -0.03))], 0.014, "brass", 10)
        foot = foot + Vector((0, 0, -0.025))
        pack.tube([foot + Vector((0, 0, -down)) for down, _ in bell], [wide for _, wide in bell], "bellflower", 18, caps=False)
        pack.blob(foot + Vector((0, 0, -0.06)), (0.02, 0.02, 0.03), "lamp", rings=8, sides=10)


CAST = {"ama": (ama_pose, ama_gear), "halibut": (halibut_pose, halibut_gear), "oma": (oma_pose, oma_gear)}

if __name__ == "__main__":
    for name in sys.argv[1:] or CAST:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.render.fps = FPS
        pose, gear = CAST[name]
        frames = relaxed()
        person = Cast(name, [*frames, frames[0]])
        person.act(pose)
        gear(person)
        person.save()
