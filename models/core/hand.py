"""Pim's right arm and Pom from `models/pim.py`, posed at the camera in first person."""

import math

import bpy
import numpy as np
import pim
from materials import material
from mathutils import Matrix, Vector
from mesh import Mesh, place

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
    pim.BROW_WIDTH[:] = [w * 1.7 for w in pim.BROW_WIDTH]  # drawn bolder than in the game, as in Crosswind
    rig = pim.build_right()
    sleeve(rig)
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
    head = set_in_glove()
    cuff(rig)
    new = [o for o in bpy.data.objects if o not in before]
    # Swap the game's flat colors for the finished materials.
    for o in new:
        for slot in getattr(o, "material_slots", ()):
            if slot.material and not slot.material.name.startswith("pim_"):
                name = slot.material.name.split(".")[0]
                # The harlequin runs the whole length of the sleeve.
                slot.material = material("pim_" + ("harlequin" if name == "jacket" else name))
    pose = rig.pose.bones
    outside = p
    for name, start, end in (("upper", s, elbow), ("forearm", elbow, w)):
        rot, o = _bone_matrix(start, end - start, Vector(back) * 0.6 + outside * 0.4 if name == "forearm" else outside)
        pose[name].matrix = Matrix.Translation(o) @ rot
        bpy.context.view_layer.update()
    # Between the two sits a half-bent bone that keeps the elbow round.
    turn = pose["upper"].matrix.to_quaternion().slerp(pose["forearm"].matrix.to_quaternion(), 0.5)
    pose["elbow"].matrix = Matrix.Translation(elbow) @ turn.to_matrix().to_4x4()
    bpy.context.view_layer.update()
    rot, o = _bone_matrix(w, point, back)
    pose["hand"].matrix = Matrix.Translation(o) @ rot
    bpy.context.view_layer.update()
    pose["hand"].scale = (1.13, 1.08, 1.1)  # a thick glove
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
    head.matrix_world = rig.matrix_world @ pose["hand"].matrix @ Matrix.Translation((0.002, 0.030, 0.036)) @ Matrix.Rotation(math.radians(17), 4, "X") @ Matrix.Diagonal((0.88, 0.82, 0.88, 1))
    bpy.context.view_layer.update()
    print(f"arm: shoulder to wrist {reach * 100:.0f} cm, elbow bent {bend:.0f} degrees", flush=True)
    return rig, new, view


def sleeve(rig):
    """The harlequin sleeve worn down, so that only a hand's width of skin shows."""
    for o in [o for o in bpy.data.objects if o.name.startswith(("sleeve_right", "lining_right"))]:
        bpy.data.objects.remove(o)
    cut = [(-0.60, 0.086), (-0.47, 0.074), (-0.32, 0.068), (-0.22, 0.062), (-0.106, 0.049), (-0.100, 0.052), (-0.086, 0.051), (-0.082, 0.041)]
    pim.limb("sleeve_right", rig, -pim.FOREARM, [(y, r, "glove" if y > -0.103 else "harlequin") for y, r in cut], 3, folds=0.085, steps=120)


def set_in_glove():
    """Pom looks out of the back of the glove: the face lies on the hand, in a padded leather rim, with a dial at each jaw."""
    root = next(o for o in bpy.data.objects if o.name.startswith("pom") and o.type == "EMPTY")
    hood = next(o for o in bpy.data.objects if o.name.startswith("pom_hood"))
    bpy.data.objects.remove(hood)
    bpy.data.objects.remove(next(o for o in bpy.data.objects if o.name.startswith("wrist_right")))
    m = Mesh("pom_rim", seed=3)
    n = 72
    a = np.linspace(0, math.tau, n + 1)
    outline = np.array([pim.mask_outline(t) for t in a])
    # Rolled leather, then a skirt that falls to the back of the hand, pinched where it is stitched.
    pinch = 1 + 0.018 * np.abs(np.sin(a * 5))[:, None]
    rings = [(0.985, 0.001), (1.03, 0.0062), (1.09, 0.0062), (1.125, 0.000), (1.13, -0.010), (1.15, -0.020), (1.17, -0.032), (1.12, -0.048)]
    g = np.array([np.concatenate([outline * k * (pinch if k > 1.1 else 1), np.full((n + 1, 1), z)], 1) for k, z in rings])
    m.grid(g[:, ::-1], "pim_glove", vary=0.5)
    m.tube(np.concatenate([outline * 1.125 * pinch, np.full((n + 1, 1), 0.0012)], 1), 0.0016, "pim_glove_light", 6, caps=False)
    for side in (-1, 1):
        m.at(place(side * 0.0435, -0.030, -0.001, ry=side * math.radians(62)))
        for r, h, mat in ((0.0165, 0.007, "pim_glove"), (0.0145, 0.0095, "pim_steel"), (0.0105, 0.0105, "pim_glove_light"), (0.0085, 0.0125, "pim_steel"), (0.003, 0.0135, "pim_ink")):
            m.lathe([(r, 0), (r, h - 0.001), (r - 0.001, h), (0.0001, h)], mat, 28, smooth=False)
    m.at()
    rim = m.build()
    rim.parent = root
    return root


def cuff(rig):
    """A wide strapped cuff and rolled edge, over the wrist."""
    m = Mesh("cuff", seed=4)
    turn = np.array(place(rx=math.pi / 2))  # lathe along the forearm
    m.at(turn)
    prof = lambda pts: [(r, z) for r, z in pts]
    m.lathe(prof([(0.033, -0.012), (0.0365, -0.009), (0.0372, 0.0), (0.0385, 0.030), (0.0400, 0.047), (0.0425, 0.050), (0.0428, 0.056), (0.0405, 0.059), (0.034, 0.058), (0.027, 0.050)]), "pim_glove", 48)
    m.lathe(prof([(0.0368, 0.005), (0.0405, 0.0055), (0.0412, 0.0225), (0.0380, 0.023)]), "pim_glove_light", 48, smooth=False)
    m.lathe(prof([(0.0385, 0.032), (0.0418, 0.0325), (0.0424, 0.0425), (0.0392, 0.043)]), "pim_glove_light", 48, smooth=False)
    m.at()
    for y in (-0.014, -0.035):
        m.box((0.014, y, 0.0385), (0.018, 0.015, 0.004), "pim_steel", 0.001)
        m.box((0.014, y, 0.0400), (0.010, 0.008, 0.004), "pim_glove", 0.001)
    obj = m.build()
    obj.parent, obj.parent_type, obj.parent_bone = rig, "BONE", "forearm"
    obj.matrix_parent_inverse = rig.data.bones["forearm"].matrix_local.inverted()
    obj.location = (0, 0, 0)
    # A child of a bone sits at its tail, so move back by its length.
    obj.matrix_parent_inverse = Matrix.Translation((0, -pim.FOREARM, 0)) @ obj.matrix_parent_inverse
    return obj


def express(whoa=0.0, raise_=0.0, angry=0.0, look_at=(0, 0), wide=0.0, grin=0.0, smirk=0.0):
    """Pom's face. `look_at` turns the eyes, right and up, in degrees. `wide` lifts the lids. A negative `angry` is worried."""
    for o in bpy.data.objects:
        if o.name.startswith("pom_mouth"):
            for k, v in (("whoa", whoa), ("grin", grin), ("smirk", smirk)):
                o.data.shape_keys.key_blocks[k].value = v
        if o.name.startswith("pom_brow"):
            o.data.shape_keys.key_blocks["raise"].value = raise_
            o.data.shape_keys.key_blocks["angry"].slider_min = -1.5
            o.data.shape_keys.key_blocks["angry"].value = angry
        if o.name.startswith("pom_lid"):
            o.rotation_euler = (-math.radians(38 * wide), 0, 0)
        if o.name.startswith("pom_eye"):
            o.rotation_euler = (-math.radians(look_at[1]), math.radians(look_at[0]), 0)
