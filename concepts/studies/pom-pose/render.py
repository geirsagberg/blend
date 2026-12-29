# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2"]
# ///
"""Pim and Pom in the cameras of Train and Encore. Distances in metres, angles in degrees."""

import os
import sys
from math import exp, radians, tan
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2] / "models"))
import pim
from kit import Part

X, Y, Z = (Vector(axis) for axis in Matrix.Identity(3))


def rx(angle):
    return Matrix.Rotation(radians(angle), 3, "X")


def ry(angle):
    return Matrix.Rotation(radians(angle), 3, "Y")


def rz(angle):
    return Matrix.Rotation(radians(angle), 3, "Z")


def place(obj, position, rotation):
    obj.matrix_world = Matrix.Translation(position) @ rotation.to_4x4()


def arm(rig, shoulder, upper, lower, hand):
    # Put the shoulder at the root of the pose, keeping the rig's origin at the rest wrist.
    place(rig, shoulder + upper @ Y * (pim.UPPER + pim.FOREARM), upper)
    bones = rig.pose.bones
    bend = (upper.transposed() @ lower).to_quaternion()
    bones["forearm"].rotation_quaternion = bend
    bones["elbow"].rotation_quaternion = Quaternion().slerp(bend, 0.5)
    bones["hand"].rotation_quaternion = (lower.transposed() @ hand).to_quaternion()
    return bones


def right_arm(shoulder, chest, lift, plane, outward, bend, twist, flex, radial):
    # Palm to thigh, thumb forward. Measure the plane from sideways towards forward.
    rest = Matrix((-Y, -Z, X)).transposed()
    upper = chest @ rz(plane) @ ry(-lift) @ rz(-plane) @ rest @ ry(outward)
    lower = upper @ rz(bend) @ ry(-twist)
    hand = lower @ rx(-flex) @ rz(radial)
    rig = pim.build_right()
    bones = arm(rig, shoulder, upper, lower, hand)
    bpy.context.view_layer.update()
    wrist = rig.matrix_world @ bones["hand"].head
    assert (wrist - shoulder).length <= 0.55
    print(f"Reach {(wrist - shoulder).length * 100:.1f} cm", flush=True)
    return bones, wrist, hand, lower


def fingers(bones, pose):
    if pose == "relaxed":
        # Bring the fingers together and let the little finger curl a bit more.
        spread = (-13, -4, 2, 15)
        curl = ((14, 21, 8), (16, 24, 10), (19, 27, 11), (22, 30, 13))
        thumb, flex = (9, 8, 7), -17
    elif pose == "fist":
        spread = (-10, -4, 2, 9)
        curl = [(75, 90, 52)] * 4
        thumb, flex = (32, 26, 35), -31
    else:
        spread = (0, 0, 0, 0)
        curl = [(20, 25, 10)] * 4
        thumb, flex = (0, 0, 0), -12
    for finger, angle, joints in zip(pim.FINGERS, spread, curl):
        for i, bend in enumerate(joints, 1):
            gather = rz(angle) if i == 1 else Matrix.Identity(3)
            bones[f"{finger}_{i}"].rotation_quaternion = (gather @ rx(-bend)).to_quaternion()
    for i, angle in enumerate(thumb, 1):
        turn = rz(-angle)
        if i == 1:
            turn = turn @ rx(flex)
        bones[f"thumb_{i}"].rotation_quaternion = turn.to_quaternion()


def left_arm(shoulder, train):
    if train:
        upper = Vector((-.26, -.91, .32)).normalized()
        lower = Vector((-.94, -.16, .30)).normalized()
        hand = rz(-65) @ rx(180) @ ry(90)
    else:
        upper = Vector((-.15, -.35, .92)).normalized()
        lower = Vector((.2, .1, .98)).normalized()
        hand = Matrix((-Y, Z, -X)).transposed()
    hinge = lower.cross(upper).normalized()

    def frame(direction):
        return Matrix((direction.cross(hinge), direction, hinge)).transposed()

    rig = pim.build_left()
    # The mannequin has no jacket to hide the open end at the shoulder.
    sleeve = bpy.data.objects["sleeve_left"].data
    mesh = bmesh.new()
    mesh.from_mesh(sleeve)
    bmesh.ops.holes_fill(mesh, edges=[e for e in mesh.edges if e.is_boundary and e.verts[0].co.y < -.54])
    mesh.to_mesh(sleeve)
    mesh.free()
    bones = arm(rig, shoulder, frame(upper), frame(lower), hand)
    for finger, angle in zip(pim.FINGERS, (12, 4, -3, -15)):
        bones[f"{finger}_1"].rotation_quaternion = (rz(angle) @ rx(-40)).to_quaternion()
        bones[f"{finger}_2"].rotation_quaternion = rx(-68).to_quaternion()
        bones[f"{finger}_3"].rotation_quaternion = rx(-65).to_quaternion()
    bones["thumb_1"].rotation_quaternion = (rz(20) @ rx(-26)).to_quaternion()
    bones["thumb_2"].rotation_quaternion = rz(22).to_quaternion()
    bones["thumb_3"].rotation_quaternion = rz(25).to_quaternion()
    if train:
        wrist = shoulder + upper * pim.UPPER + lower * pim.FOREARM
        rail = Part("Window frame")
        rail.tube([(0, 0, -.9), (0, 0, .5)], .010, "cream", sides=32)
        rail.build().location = wrist + hand @ Vector((0, .081, -.032))


def mannequin(chest, head, look, gaze):
    body = Part("Torso")
    pim.loft(body, [pim.ring(h - pim.SHOULDER, w, f, b) for h, w, f, b in pim.TRUNK], "cream")
    body.blob((0, .016, .106), (.053, .054, .070), "cream", rings=20, sides=32)
    for side in (-1, 1):
        body.blob((side * .144, 0, 0), (.050, .050, .050), "jacket", rings=20, sides=32)
    place(body.build(), Vector(), chest)

    skull = Part("Head")
    rows = [
        (-.105, .016, .070, -.050), (-.098, .032, .079, -.018),
        (-.078, .052, .082, .043), (-.046, .066, .087, .075),
        (-.022, .074, .090, .089), (.005, .077, .086, .098),
        (.032, .078, .089, .098), (.062, .074, .084, .093),
        (.087, .059, .070, .075), (.106, .038, .044, .050), (.115, .006, .006, .006),
    ]
    rings = []
    for i in range(81):
        h = -.105 + .220 * i / 80
        width, front, back = pim.sample(rows, h)
        ridge = max(0, min(1, (.022 - h) / .048, (h + .038) / .012))
        rings.append([(x, y + .020 * ridge * exp(-(x / .010)**2) if y > .055 else y, z)
                      for x, y, z in pim.ring(h, width, front, back, sides=96)])
    pim.loft(skull, rings, "cream", sides=96)
    for side in (-1, 1):
        skull.at().blob((side * .074, -.007, -.015), (.012, .017, .030), "cream", rings=18, sides=24)
        skull.at(side * .032, .079, .002, rz=radians(-side * 25))
        skull.blob((0, 0, 0), (.016, .004, .006), "ceramic")
        skull.blob((gaze, .003, -.001), (.005, .002, .005), "ink")
        skull.tube([(-.016, .001, .012), (0, .004, .017), (.016, .001, .012)], [.001,.002,.001], "ink")
    skull.at()
    skull.tube([(i * .005, .086 - .00024 * i*i, -.061 + .00034 * i*i) for i in range(-6, 7)], .0016, "ink")
    place(skull.build(), head, look)


def studio():
    scene = bpy.context.scene
    gray = {"glove": .058, "glove_light": .155, "ink": .009, "iris": .13, "brow": .06,
            "brass": .38, "ceramic": .84, "skin": .43, "nail": .62, "cream": .48}
    for mat in bpy.data.materials:
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        base = bsdf.inputs["Base Color"]
        for link in list(base.links):
            mat.node_tree.links.remove(link)
        base.default_value = (gray.get(mat.name, .205),) * 3 + (1,)
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.color = (.32,) * 3
    for name, at, energy, size in (("Key", (1, 1.4, 1.8), 85, 1.3), ("Fill", (-.25, 1, -.8), 8, 1.2), ("Rim", (-.6, -.7, 1), 90, .85)):
        light = bpy.data.lights.new(name, "AREA")
        light.energy, light.shape, light.size = energy, "DISK", size
        obj = bpy.data.objects.new(name, light)
        scene.collection.objects.link(obj)
        place(obj, Vector(at), Vector(at).to_track_quat("Z", "Y").to_matrix())
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 8
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 3
    scene.render.resolution_x, scene.render.resolution_y = 1672, 941
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "BW"
    scene.render.dither_intensity = 0
    return scene


def render(scene, name, at, direction, up, lens):
    camera = scene.camera
    camera.data.lens = lens
    side = direction.cross(up).normalized()
    place(camera, at, Matrix((side, side.cross(direction), -direction)).transposed())
    scene.render.filepath = str(HERE / f"{name}.png")
    bpy.ops.render.render(write_still=True)


ORIGINAL = pim.MOUNT


def cuff_seat():
    # The wrist version pivots directly on the cuff. Leave the hand free to flex.
    bpy.data.objects["straps"].hide_render = True
    seat = Part("Swivel")
    at = pim.MOUNT.translation
    if at.z < 0:
        seat.at(ry=radians(180))
    # Keep the foot on the leather as the pivot approaches the edge of the cuff.
    foot = min(at.y, -.014)
    seat.tube([(0, foot, .027), (0, foot, .036), (0, at.y, .044)],
              [.021, .020, .014], "glove_light", sides=48)
    pim.bind(seat.build(), bpy.data.objects["pim_right"], "forearm")


def mount(train, variant, chest, palm):
    # Arm angles are lift, plane, outward rotation, bend, twist, flexion and radial deviation.
    if palm:
        inward = palm == "in"
        pim.MOUNT = Matrix.Translation((0, -.003, -.060 if inward else .064))
        angles = (72, 4, 85, 114, -78 if inward else 89, 0, 0)
        tilt, swivel, bank = (-4, 9 if inward else 22, 0)
    elif variant == "current-hand":
        pim.MOUNT = ORIGINAL
        angles = (60, 61, 25, 126, 87, 28, 1) if train else (74, 113, -44, 86, 5, 18, 0)
        tilt, swivel, bank = (23, 87, 0) if train else (28, 33, 25)
    elif variant == "large-cuff":
        pim.MOUNT = Matrix.Translation((0, -.018, .066))
        angles = (72, 4, 85, 114, 89, 0, 0) if train else (84, 114, -27, 79, 21, 0, 0)
        tilt, swivel, bank = (-4 if train else 0, 22, 0)
    elif variant == "thin-cuff":
        pim.MOUNT = Matrix.Translation((0, -.018, .061))
        angles = (69, 4, 81, 121, 90, 22, -3) if train else (80, 115, -30, 85, 18, 17, 3)
        tilt, swivel, bank = (0, 22, 0)
    else:
        dish = variant == "dish-hand"
        pim.MOUNT = Matrix.Translation((0, .036, .040 if dish else .047))
        angles = (59, 10, 75, 129, 90, 28, 1) if train else (74, 116, -27, 88, 18, 27, 2)
        tilt, swivel, bank = (-5, 20, 10) if dish else (0, 27, 13)

    bones, wrist, hand, lower = right_arm(chest @ (.16 * X), chest, *angles)
    rotation = rx(tilt) @ ry(-swivel) @ rz(bank)
    if palm == "in":
        # Wear the swivel on the palm side, like a watch turned inside the wrist.
        rotation = ry(180) @ rotation
    neck = bones["pom_neck"]
    if variant.endswith("-cuff"):
        cuff_seat()
        # Cancel the wrist bend so the swivel stays on the forearm.
        relative = hand.transposed() @ lower
        rotation = relative @ rotation
        neck.location = relative @ pim.MOUNT.translation - pim.MOUNT.translation
    neck.rotation_quaternion = (pim.MOUNT.to_3x3().transposed() @ rotation).to_quaternion()
    pim.MOUNT = ORIGINAL

    if variant == "large-cuff":
        bpy.data.objects["pom"].scale *= 1.15
    if variant != "current-hand":
        bpy.data.objects["pom_face"].scale.z = 2 / 3
        hood = bpy.data.objects["pom_hood"]
        hood.scale.z = 25 / 52
        if variant == "dish-hand":
            # Turn the dome back in on itself behind the rim, leaving the fittings alone.
            for v in hood.data.vertices:
                if v.co.z < -.010:
                    v.co.z = -.010 - .018 * (1 - ((v.co.z + .030) / .020) ** 2)
    return bones, wrist, hand


def check_mount(cuff):
    # Test the deformed meshes in the same space, including the curled fingers.
    graph = bpy.context.evaluated_depsgraph_get()

    def surface(name):
        obj = bpy.data.objects[name].evaluated_get(graph)
        points = [obj.matrix_world @ v.co for v in obj.data.vertices]
        return BVHTree.FromPolygons(points, [p.vertices[:] for p in obj.data.polygons])

    hood = surface("pom_hood")
    support = surface("Swivel" if cuff else "straps")
    assert hood.overlap(support), "Hood detached"
    if cuff:
        assert support.overlap(surface("wrist_right")), "Swivel detached"
    for name in ("glove_right", "wrist_right", "Head"):
        target = surface(name)
        assert not hood.overlap(target), f"Hood intersects {name}"


def study(name, variant, palm=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    train = name == "train"
    chest = ry(6) @ rz(-20) if train else ry(178) @ rz(60) @ rx(-4)
    head = chest @ Vector((0, .035, .195))
    look = rz(-55) @ rx(-12) if train else ry(180) @ rz(50)
    mannequin(chest, head, look, .007 if train else -.007)
    left_arm(chest @ (-.16 * X), train)
    mannequin_parts = list(bpy.context.scene.objects)
    bones, wrist, hand = mount(train, variant, chest, palm)
    objects = bpy.data.objects
    objects["pom_mouth"].data.shape_keys.key_blocks["grin"].value = 1
    for letter in "lr":
        objects["pom_lid_" + letter].rotation_euler.x = radians(-30)
        objects["pom_eye_" + letter].rotation_euler = (radians(-7 if train else 5), radians(14 if train else -13), 0)
    scene = studio()
    side = hand @ ry(180) if palm == "in" else hand
    focus = wrist + side @ Vector((0, .046, .025))
    view = side @ Vector((1, .18, -.32)).normalized()
    poses = ("relaxed",) if variant == "large-cuff" else ("open", "fist")
    for pose in poses:
        fingers(bones, pose)
        bpy.context.view_layer.update()
        label = f"{name}-palm-{palm}" if palm else f"{name}-{variant}-{pose}"
        print(label)
        check_mount(variant.endswith("-cuff"))
        for obj in mannequin_parts:
            obj.hide_render = False
        objects["sleeve_right"].hide_render = False
        if train:
            render(scene, label, head + Vector((.06, 1.1, -.05)), rx(7) @ -Y, Z, 35)
        else:
            render(scene, label, head + Vector((1.65 * tan(radians(10)), 1.65, -.12)), -Y, Z, 30)
        for obj in mannequin_parts:
            obj.hide_render = True
        objects["sleeve_right"].hide_render = train
        render(scene, label + "-side", focus - view * .67, view, side @ Z, 58)


for palm in ("out", "in"):
    study("train", "large-cuff", palm)
for variant in ("large-cuff", "thin-cuff", "current-hand", "thin-hand", "dish-hand"):
    for painting in ("encore", "train"):
        study(painting, variant)
os._exit(0)  # bpy can crash while unloading
