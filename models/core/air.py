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
    e1 = g.math("EXPONENT", ((dz + z0 - a["floor"]) / -h).min(4.0))
    mean = (e0 - e1) * h / dz
    fog = (1 - g.math("EXPONENT", d * mean / -a["reach"])).min(a["most"])
    toward = g.vmath("DOT_PRODUCT", incoming, tuple(-c for c in a["sun"]), out="Value").max(0) ** a["focus"]
    color = (0.75, 0.75, 0.75) if look.clay else g.mix(toward, a["color"], a["glow"])
    return g.blend(fog * camera.max(glossy), shader, g.emit(color))


def sky(file, turn=0.0, strength=1.0, tint=None, horizon=None):
    """An HDRI sky. `tint(g, color)` may repaint it; the haze color takes over at the horizon."""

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


def rain(eye, count, near=0.7, far=45.0, wind=(-0.25, 0.1, -1.0), length=0.055, width=1.3, color=(0.5, 0.62, 0.6), strength=0.8, alpha=0.3, seed=1, keep=None):
    """Falling rain in front of the camera. Streaks have a real position, so near things hide far drops. `width` is in pixels of a 1920 picture."""
    if look.clay:
        return
    from mesh import Mesh, put, unit

    rng = np.random.default_rng(seed)
    cam = eye.data
    half = 18 / cam.lens * 1.15
    d = near * (far / near) ** (rng.random(count) ** 0.75)
    p = np.stack([rng.uniform(-1, 1, count) * half * d, rng.uniform(-1, 1, count) * half * 0.62 * d, -d], 1)
    m = np.array(eye.matrix_world)
    p = p @ m[:3, :3].T + m[:3, 3]
    if keep is not None:
        ok = keep(p)
        p, d = p[ok], d[ok]
    n = len(p)
    w = unit(wind) + rng.normal(0, 0.035, (n, 3))
    w /= np.linalg.norm(w, axis=1, keepdims=True)
    to = p - m[:3, 3]
    s = np.cross(w, to)
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    px = cam.sensor_width / cam.lens / 1920
    wide = (s.T * d * px * width * rng.uniform(0.5, 1.3, n)).T / 2
    long = (w.T * length * np.sqrt(d * 3) * rng.uniform(0.5, 1.5, n) * 2.2).T
    v = np.stack([p - wide, p + wide, p + wide * 0.4 + long, p - wide * 0.4 + long], 1)
    b = np.arange(n)[:, None] * 4 + np.arange(4)
    from materials import RECIPES

    def streak(g):
        r = g.attribute("vary")
        _, along, _ = g.split(g.uv())
        fade = g.ramp(along, 0, 0.35) * g.ramp(along, 1, 0.6)
        return g.blend(fade * alpha * (0.35 + r * 0.9), g.node("ShaderNodeBsdfTransparent"), g.emit(color, strength))

    RECIPES["rain"] = (streak, {"bare": True})
    k = Mesh("rain")
    k.add(v, b, "rain", uv=np.tile([(0, 0), (1, 0), (1, 1), (0, 1)], (n, 1)), vary=rng.random(n))
    obj = put(k.data())
    obj.visible_diffuse = obj.visible_glossy = obj.visible_shadow = obj.visible_transmission = False
    return obj


def splashes(points, count, eye, size=0.05, color=(0.6, 0.72, 0.7), strength=0.9, seed=2):
    """Drops that burst where rain hits an edge. `points` are places on that edge."""
    if look.clay:
        return
    from materials import RECIPES
    from mesh import Mesh, put

    rng = np.random.default_rng(seed)
    points = np.asarray(points, float)
    p = points[rng.integers(0, len(points), count)] + rng.normal(0, 0.03, (count, 3))
    d = rng.normal(0, 0.55, (count, 3)) + (0, 0, 1)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    reach = size * rng.exponential(1.0, count)[:, None]
    a, b = p + d * reach * 0.4, p + d * reach * 1.5
    to = p - np.array(eye.location)
    s = np.cross(d, to)
    s /= np.linalg.norm(s, axis=1, keepdims=True)
    far = np.linalg.norm(to, axis=1, keepdims=True)
    s = s * far * eye.data.sensor_width / eye.data.lens / 1920 * 0.8
    RECIPES["splash"] = (lambda g: g.blend(0.5, g.node("ShaderNodeBsdfTransparent"), g.emit(color, strength)), {"bare": True})
    k = Mesh("splash")
    k.add(np.stack([a - s, a + s, b + s * 0.3, b - s * 0.3], 1), np.arange(count)[:, None] * 4 + np.arange(4), "splash")
    obj = put(k.data())
    obj.visible_diffuse = obj.visible_glossy = obj.visible_shadow = False


def shaft(top, foot, r0, r1, color, strength):
    """Daylight falling through haze, as a soft cone of light."""
    if look.clay:
        return
    from materials import RECIPES
    from mesh import Mesh

    top, foot = np.asarray(top, float), np.asarray(foot, float)

    def lit(g):
        from nodes import S

        geo = g.node("ShaderNodeNewGeometry", out=None)
        n, v = S(g, geo.outputs["Normal"]), S(g, geo.outputs["Incoming"])
        edge = g.vmath("DOT_PRODUCT", n, v, out="Value").abs() ** 2.2
        z = g.split(g.world())[2]
        fade = g.ramp(z, foot[2], top[2], 0.35, 1.0)
        streak = 0.7 + g.noise(g.scale(g.world(), 0.5, 0.5, 0.02), 1.0, 3) * 0.6
        out = g.node("ShaderNodeAddShader", out=None)
        g.set(out.inputs[0], g.node("ShaderNodeBsdfTransparent"))
        g.set(out.inputs[1], g.emit(color, edge * fade * streak * strength))
        return S(g, out.outputs[0])

    RECIPES["shaft"] = (lit, {"bare": True})
    m = Mesh("shaft")
    m.tube([top, foot], [r0, r1], "shaft", 48, caps=False)
    obj = m.build()
    obj.visible_diffuse = obj.visible_shadow = False


def steam(foot, height=12.0, lean=0.35, seed=0, sun=(1, 1, 1), sky=(0.3, 0.35, 0.4), light=(0.8, 0.45, 0.4), thick=1.0, opacity=1.0, start=0.07):
    """A plume on a card that faces the camera. `light` says where the light is from: right, away and up. Colors are of the sun and the sky in the steam."""
    if look.clay:
        return
    import vapor
    from materials import RECIPES
    from mesh import Mesh

    file = vapor.plume(seed, lean, light, thick, start)
    eye = np.array(bpy.context.scene.camera.location)
    foot = np.asarray(foot, float)
    d = foot - eye
    right = np.array([d[1], -d[0], 0]) / np.hypot(d[0], d[1])
    w = height * vapor.NX / vapor.NZ
    m = Mesh("steam")
    q = [foot - right * w / 2, foot + right * w / 2, foot + right * w / 2 + (0, 0, height), foot - right * w / 2 + (0, 0, height)]
    name = f"steam_{len(bpy.data.objects)}"

    def lit(g):
        n = g.image(file, g.uv(), data=True, box=False)
        from nodes import S

        a = S(g, n.socket.node.outputs["Alpha"])
        r, b, _ = g.split(n)
        color = g.vmath("ADD", g.times(sun, r), g.times(sky, b))
        n.socket.node.extension = "CLIP"
        return g.blend(a * opacity, g.node("ShaderNodeBsdfTransparent"), g.emit(color))

    RECIPES[name] = (lit, {"bare": True})
    m.add(q, [(0, 1, 2, 3)], name, uv=[(0, 0), (1, 0), (1, 1), (0, 1)])
    obj = m.build()
    obj.visible_diffuse = obj.visible_shadow = False
    return obj
