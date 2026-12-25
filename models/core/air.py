"""Sky, haze, lamps, rain and steam."""

import math

import bpy
import look
import numpy as np
from mathutils import Vector
from nodes import Graph


def haze(g, shader):
    """Fade a surface into the air by its distance. Haze pools low and glows towards the light."""
    a = look.air
    ray = g.node("ShaderNodeLightPath", out=None)
    from nodes import S

    camera = S(g, ray.outputs["Is Camera Ray"])
    glossy = S(g, ray.outputs["Is Glossy Ray"])
    length = S(g, ray.outputs["Ray Length"])
    view = g.node("ShaderNodeCameraData", out="View Distance")
    d = g.lerp(camera, length, view)
    geo = g.node("ShaderNodeNewGeometry", out=None)
    z = g.split(S(g, geo.outputs["Position"]))[2]
    incoming = S(g, geo.outputs["Incoming"])
    # Mean density between the eye and the surface, for air that thins exponentially with height.
    h, z0 = a["height"], bpy.context.scene.camera.location.z if bpy.context.scene.camera else 0
    e0 = math.exp(-max(-4.0, (z0 - a["floor"]) / h))
    dz = z - z0
    dz = g.math("ADD", dz, (dz.abs() < 0.05) * 0.1)
    e1 = g.math("EXPONENT", ((z - a["floor"]) / -h).min(4.0))
    mean = (e0 - e1) * h / dz
    fog = (1 - g.math("EXPONENT", d * mean / -a["reach"])).min(a["most"])
    toward = g.vmath("DOT_PRODUCT", incoming, tuple(-c for c in a["sun"]), out="Value").max(0) ** a["focus"]
    color = (0.75, 0.75, 0.75) if look.clay else g.mix(toward, a["color"], a["glow"])
    return g.blend(fog * camera.max(glossy), shader, g.emit(color))


def sky(file, turn=0.0, strength=1.0, tint=None, horizon=None):
    """An HDRI sky. `tint(g, color)` may repaint it; the haze color takes over at the horizon."""
    from nodes import S

    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    g = Graph(world.node_tree)
    v = g.node("ShaderNodeTexCoord", out="Generated")
    m = g.node("ShaderNodeMapping", {"Vector": v, "Rotation": (0, 0, math.radians(turn))})
    img = bpy.data.images.load(str(file), check_existing=True)
    color = g.node("ShaderNodeTexEnvironment", {"Vector": m}, image=img)
    color = g.times(color, strength)
    if tint:
        color = tint(g, color, v)
    a = look.air
    z = g.split(v)[2]
    toward = g.vmath("DOT_PRODUCT", v, a["sun"], out="Value").max(0) ** a["focus"]
    air = g.mix(toward, a["color"], a["glow"])
    lo, hi, most = horizon or (0.0, 0.25, 0.9)
    color = g.mix(g.ramp(z, lo, hi, most, 0.0), color, air)
    out = g.node("ShaderNodeOutputWorld", out=None)
    g.set(out.inputs["Surface"], g.node("ShaderNodeBackground", {"Color": color, "Strength": 1.0}))
    world.cycles.sampling_method = "AUTOMATIC"
    return world


def plain_sky(color=(0.8, 0.8, 0.8), strength=1.0):
    world = bpy.data.worlds.new("sky")
    bpy.context.scene.world = world
    world.use_nodes = True
    g = Graph(world.node_tree)
    v = g.node("ShaderNodeTexCoord", out="Generated")
    z = g.split(v)[2]
    c = g.mix(g.ramp(z, -0.1, 0.7), color, tuple(k * 0.62 for k in color))
    out = g.node("ShaderNodeOutputWorld", out=None)
    g.set(out.inputs["Surface"], g.node("ShaderNodeBackground", {"Color": c, "Strength": strength}))


def sun(toward, strength=3.0, color=(1, 0.9, 0.75), angle=1.0):
    data = bpy.data.lights.new("sun", "SUN")
    data.energy, data.color, data.angle = strength, color, math.radians(angle)
    obj = bpy.data.objects.new("sun", data)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector(toward).to_track_quat("Z", "Y")
    bpy.context.scene.collection.objects.link(obj)
    return obj


def lamp(p, watts=60, color=(1, 0.62, 0.28), size=0.12, spot=None, aim=(0, 0, -1), glossy=True):
    data = bpy.data.lights.new("lamp", "SPOT" if spot else "POINT")
    data.energy, data.color, data.shadow_soft_size = watts, color, size
    if spot:
        data.spot_size, data.spot_blend = math.radians(spot), 0.6
    obj = bpy.data.objects.new("lamp", data)
    obj.location = p
    if spot:
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = (-Vector(aim)).to_track_quat("Z", "Y")
    obj.visible_camera = False
    obj.visible_glossy = glossy
    bpy.context.scene.collection.objects.link(obj)
    return obj


def panel(p, aim, w, h, watts, color):
    """A soft rectangular light, for a lit window or a gap of sky."""
    data = bpy.data.lights.new("panel", "AREA")
    data.shape, data.size, data.size_y, data.energy, data.color = "RECTANGLE", w, h, watts, color
    obj = bpy.data.objects.new("panel", data)
    obj.location = p
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (-Vector(aim)).to_track_quat("Z", "Y")
    obj.visible_camera = obj.visible_glossy = False
    bpy.context.scene.collection.objects.link(obj)
    return obj


def camera(p, at=None, fov=80, turn=None, roll=0.0, near=0.02):
    """The view. `fov` is horizontal."""
    data = bpy.data.cameras.new("eye")
    data.sensor_width = 36
    data.lens = 18 / math.tan(math.radians(fov) / 2)
    data.clip_start, data.clip_end = near, 20000
    obj = bpy.data.objects.new("eye", data)
    obj.location = p
    aim = Vector(at) - Vector(p) if at is not None else Vector(turn)
    q = aim.to_track_quat("-Z", "Y")
    obj.rotation_mode = "QUATERNION"
    from mathutils import Quaternion

    obj.rotation_quaternion = q @ Quaternion((0, 0, 1), math.radians(roll))
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.scene.camera = obj
    bpy.context.view_layer.update()
    return obj
