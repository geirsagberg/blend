"""A small language for shader nodes, so materials read like formulas."""

import bpy


class S:
    """A socket that takes part in arithmetic."""

    def __init__(self, g, socket):
        self.g, self.socket = g, socket

    def _m(self, op, *others):
        return self.g.math(op, self, *others)

    __add__ = __radd__ = lambda s, o: s._m("ADD", o)
    __mul__ = __rmul__ = lambda s, o: s._m("MULTIPLY", o)
    __sub__ = lambda s, o: s._m("SUBTRACT", o)
    __rsub__ = lambda s, o: s.g.math("SUBTRACT", o, s)
    __truediv__ = lambda s, o: s._m("DIVIDE", o)
    __rtruediv__ = lambda s, o: s.g.math("DIVIDE", o, s)
    __pow__ = lambda s, o: s._m("POWER", o)
    __gt__ = lambda s, o: s._m("GREATER_THAN", o)
    __lt__ = lambda s, o: s._m("LESS_THAN", o)
    __neg__ = lambda s: s * -1

    def floor(self):
        return self._m("FLOOR")

    def frac(self):
        return self._m("FRACT")

    def abs(self):
        return self._m("ABSOLUTE")

    def min(self, o):
        return self._m("MINIMUM", o)

    def max(self, o):
        return self._m("MAXIMUM", o)

    def clamp(self):
        return self.max(0).min(1)


class Graph:
    def __init__(self, tree):
        self.tree = tree
        tree.nodes.clear()

    def set(self, socket, value):
        if value is None:
            return
        if isinstance(value, S):
            self.tree.links.new(value.socket, socket)
        elif isinstance(value, (tuple, list)):
            n = len(socket.default_value)
            socket.default_value = (*value, 1)[:n] if len(value) < n else tuple(value)[:n]
        else:
            try:
                socket.default_value = value
            except (TypeError, ValueError):
                socket.default_value = [value] * len(socket.default_value)

    def node(self, kind, inputs=None, out=0, **props):
        n = self.tree.nodes.new(kind)
        for k, v in props.items():
            setattr(n, k, v)
        for k, v in (inputs or {}).items():
            self.set(n.inputs[k], v)
        return S(self, n.outputs[out]) if out is not None else n

    def math(self, op, *args):
        return self.node("ShaderNodeMath", dict(enumerate(args)), operation=op)

    def vmath(self, op, *args, out=0):
        return self.node("ShaderNodeVectorMath", dict(enumerate(args)), operation=op, out=out)

    # Coordinates
    def world(self):
        return self.node("ShaderNodeNewGeometry", out="Position")

    def object(self):
        return self.node("ShaderNodeTexCoord", out="Object")

    def uv(self):
        return self.node("ShaderNodeUVMap", uv_map="UVMap")

    def normal(self):
        return self.node("ShaderNodeNewGeometry", out="Normal")

    def attribute(self, name):
        return self.node("ShaderNodeAttribute", attribute_name=name, out="Fac")

    def vary(self):
        """A random number per shape and per copy."""
        return (self.attribute("vary") + self.node("ShaderNodeObjectInfo", out="Random")).frac()

    def split(self, v):
        n = self.node("ShaderNodeSeparateXYZ", {0: v}, out=None)
        return [S(self, o) for o in n.outputs]

    def join(self, x=0, y=0, z=0):
        return self.node("ShaderNodeCombineXYZ", {0: x, 1: y, 2: z})

    def scale(self, v, x, y=None, z=None):
        y, z = (x if y is None else y), (x if z is None else z)
        return self.vmath("MULTIPLY", v, (x, y, z))

    # Patterns, all 0 to 1
    def noise(self, v, scale=1.0, detail=4, rough=0.55, warp=0.0, dims="3D", w=None):
        return self.node("ShaderNodeTexNoise", {"Vector": v, "Scale": scale, "Detail": detail, "Roughness": rough, "Distortion": warp, **({"W": w} if w is not None else {})}, noise_dimensions=dims)

    def cells(self, v, scale=1.0, feature="F1", out="Distance", rand=1.0):
        return self.node("ShaderNodeTexVoronoi", {"Vector": v, "Scale": scale, "Randomness": rand}, feature=feature, out=out)

    def random(self, v):
        return self.node("ShaderNodeTexWhiteNoise", {"Vector": v}, noise_dimensions="3D")

    def ramp(self, x, a, b, lo=0.0, hi=1.0):
        """Smooth from lo to hi as x goes from a to b."""
        return self.node("ShaderNodeMapRange", {0: x, 1: a, 2: b, 3: lo, 4: hi}, interpolation_type="SMOOTHSTEP", clamp=True)

    def linear(self, x, a, b, lo=0.0, hi=1.0):
        return self.node("ShaderNodeMapRange", {0: x, 1: a, 2: b, 3: lo, 4: hi}, clamp=True)

    def mix(self, t, a, b, blend="MIX"):
        """Mix two colors."""
        n = self.node("ShaderNodeMix", out=None, data_type="RGBA", blend_type=blend)
        self.set(n.inputs[0], t)
        self.set(n.inputs[6], a)
        self.set(n.inputs[7], b)
        return S(self, n.outputs[2])

    def lerp(self, t, a, b):
        n = self.node("ShaderNodeMix", out=None, data_type="FLOAT")
        self.set(n.inputs[0], t)
        self.set(n.inputs[2], a)
        self.set(n.inputs[3], b)
        return S(self, n.outputs[0])

    def times(self, color, value):
        """A color times a number or a color."""
        return self.vmath("MULTIPLY", color, value)

    def curve(self, x, stops):
        n = self.node("ShaderNodeValToRGB", {0: x}, out=None)
        e = n.color_ramp.elements
        while len(e) < len(stops):
            e.new(0.5)
        for el, (pos, col) in zip(e, stops):
            el.position, el.color = pos, (*col, 1)
        return S(self, n.outputs[0])

    def adjust(self, color, hue=0.5, sat=1.0, val=1.0):
        return self.node("ShaderNodeHueSaturation", {"Hue": hue, "Saturation": sat, "Value": val, "Color": color})

    def gray(self, color):
        return self.node("ShaderNodeRGBToBW", {0: color})

    def image(self, file, v, data=False, box=True):
        img = bpy.data.images.load(str(file), check_existing=True)
        if data:
            img.colorspace_settings.name = "Non-Color"
        n = self.node("ShaderNodeTexImage", {"Vector": v}, out=None, image=img, projection="BOX" if box else "FLAT")
        if box:
            n.projection_blend = 0.15
        return S(self, n.outputs[0])

    def bump(self, height, strength=0.5, distance=0.01, normal=None):
        return self.node("ShaderNodeBump", {"Height": height, "Strength": strength, "Distance": distance, "Normal": normal})

    # Shaders
    def principled(self, color, rough=0.6, metal=0.0, normal=None, **extra):
        return self.node("ShaderNodeBsdfPrincipled", {"Base Color": color, "Roughness": rough, "Metallic": metal, "Normal": normal, **{k.replace("_", " "): v for k, v in extra.items()}})

    def emit(self, color, strength=1.0):
        return self.node("ShaderNodeEmission", {0: color, 1: strength})

    def blend(self, t, a, b):
        return self.node("ShaderNodeMixShader", {0: t, 1: a, 2: b})

    def output(self, surface=None, volume=None):
        n = self.node("ShaderNodeOutputMaterial", out=None)
        self.set(n.inputs["Surface"], surface)
        self.set(n.inputs["Volume"], volume)
