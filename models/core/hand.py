"""Pim's right arm and Pom from `models/pim.py`, posed at the camera in first person."""

import math

import bpy
import pim
from materials import material
from mathutils import Matrix, Vector

REACH = 0.52  # the arm never straightens all the way


def _bone_matrix(origin, along, back):
    """Bones run along +Y with their back towards +Z."""
    y = Vector(along).normalized()
    z = Vector(back)
    z = (z - y * z.dot(y)).normalized()
    x = y.cross(z)
    return Matrix((x, y, z)).transposed().to_4x4(), Vector(origin)


def right_arm(eye, shoulder, wrist, point, back, pole, curl=0.9, thumb=0.85):
    """Places the arm. All arguments are in camera space: x right, y forward, z up. Returns the rig and how long the reach is."""
    before = set(bpy.data.objects)
    rig = pim.build_right()
    new = [o for o in bpy.data.objects if o not in before]
    s, w = Vector(shoulder), Vector(wrist)
    reach = (w - s).length
    assert reach <= REACH, f"the wrist is {reach * 100:.0f} cm from the shoulder"
    a, b = pim.UPPER, pim.FOREARM
    d = (w - s).normalized()
    along = (a * a - b * b + reach * reach) / (2 * reach)
    out = math.sqrt(max(0, a * a - along * along))
    p = Vector(pole)
    p = (p - d * p.dot(d)).normalized()
    elbow = s + d * along + p * out
    bend = 180 - math.degrees((s - elbow).angle(w - elbow))
    view = eye.matrix_world @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
    rig.matrix_world = view
    bpy.context.view_layer.update()
    # Swap the game's flat colors for the finished materials.
    for o in new:
        for slot in getattr(o, "material_slots", ()):
            if slot.material:
                slot.material = material("pim_" + slot.material.name.split(".")[0])
    pose = rig.pose.bones
    outside = p
    for name, start, end in (("upper", s, elbow), ("forearm", elbow, w)):
        rot, o = _bone_matrix(start, end - start, Vector(back) * 0.6 + outside * 0.4 if name == "forearm" else outside)
        pose[name].matrix = Matrix.Translation(o) @ rot
        bpy.context.view_layer.update()
    rot, o = _bone_matrix(w, point, back)
    pose["hand"].matrix = Matrix.Translation(o) @ rot
    bpy.context.view_layer.update()
    for i, finger in enumerate(("index", "middle", "ring", "pinky")):
        c = curl + 0.02 * i
        for k, deg in enumerate((-80 * c, -96 * c - 7, -62 * c - 5)):
            pose[f"{finger}_{k + 1}"].rotation_mode = "XYZ"
            pose[f"{finger}_{k + 1}"].rotation_euler = (math.radians(deg), 0, 0)
    # The thumb closes over the fingers.
    for k, turn in enumerate(((-46, 0, -34), (0, 0, -34), (0, 0, -48))):
        pose[f"thumb_{k + 1}"].rotation_mode = "XYZ"
        pose[f"thumb_{k + 1}"].rotation_euler = [math.radians(v * thumb) for v in turn]
    bpy.context.view_layer.update()
    print(f"arm: shoulder to wrist {reach * 100:.0f} cm, elbow bent {bend:.0f} degrees", flush=True)
    return rig, new, view


def express(whoa=0.0, raise_=0.0, angry=0.0, look_at=(0, 0), grin=0.0, smirk=0.0):
    """Pom's face. `look_at` turns the eyes, right and up, in degrees."""
    for o in bpy.data.objects:
        if o.name.startswith("pom_mouth"):
            for k, v in (("whoa", whoa), ("grin", grin), ("smirk", smirk)):
                o.data.shape_keys.key_blocks[k].value = v
        if o.name.startswith("pom_brow"):
            o.data.shape_keys.key_blocks["raise"].value = raise_
            o.data.shape_keys.key_blocks["angry"].value = angry
        if o.name.startswith("pom_eye"):
            o.rotation_euler = (-math.radians(look_at[1]), math.radians(look_at[0]), 0)
