"""Every surface in Saltcourt. Colors are linear. Wear follows water and use: streaks below ledges, rust at joints, grime in corners."""

import bpy
import look
import rooms
from air import haze
from nodes import Graph, S
from textures import texture

RECIPES = {}


def recipe(*names, **options):
    def keep(fn):
        for n in names:
            RECIPES[n] = (fn, options)
        return fn

    return keep


def material(name):
    if look.clay:
        return _clay(name)
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    assert name in RECIPES, f"no recipe for {name}"
    fn, options = RECIPES[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    g = Graph(mat.node_tree)
    glows = options.get("glows", False)
    out = fn(g, **{k: v for k, v in options.items() if k not in ("glows", "bare")})
    g.output(out if options.get("bare") else haze(g, out))
    # Haze is emission, so only true lamps may count as lights.
    mat.cycles.emission_sampling = "AUTO" if glows else "NONE"
    return mat


def _clay(name):
    thin = name == "solar"
    key = "clay_thin" if thin else "clay"
    if key in bpy.data.materials:
        return bpy.data.materials[key]
    mat = bpy.data.materials.new(key)
    mat.use_nodes = True
    g = Graph(mat.node_tree)
    s = g.node("ShaderNodeBsdfDiffuse", {0: (0.42,) * 3})
    if thin:
        s = g.blend(0.6, g.node("ShaderNodeBsdfTransparent"), s)
    g.output(haze(g, s))
    mat.cycles.emission_sampling = "NONE"
    return mat


# ------------------------------------------------------------------ helpers


def spread(g):
    """UVs in meters, shifted for every copy so textures do not repeat."""
    r = g.node("ShaderNodeObjectInfo", out="Random")
    return g.vmath("ADD", g.uv(), g.join(r * 7.3, r * 3.1, 0))


def tex(g, name, size, kind="color", v=None):
    v = v or spread(g)
    return g.image(texture(name, kind), g.scale(v, 1 / size), data=kind != "color", box=False)


def streaks(g, scale=1.0):
    """Marks where rain has run down a wall. Zero on floors."""
    x, y, z = g.split(g.world())
    side = g.ramp(g.split(g.normal())[2].abs(), 0.75, 0.4)
    n = g.noise(g.join(x * 2.3 * scale, y * 2.3 * scale, z * 0.11 * scale), 1.0, 5, 0.6)
    return g.ramp(n, 0.5, 0.72) * side


def up(g):
    return g.ramp(g.split(g.normal())[2], 0.6, 0.95)


def corner(g, distance=0.5):
    """Dark in creases and where things meet."""
    ao = g.node("ShaderNodeAmbientOcclusion", {"Distance": distance}, out="AO", samples=4)
    return g.ramp(ao, 0.35, 0.95)


def finish(g, color, rough=0.7, height=None, strength=0.5, distance=0.01, metal=0.0, porous=1.0, floor=False, coat=0.0, **extra):
    """The last step for most surfaces: relief and rain."""
    normal = g.bump(height, strength, distance) if height is not None else None
    if look.wet:
        w = look.wet
        rough = rough * (1 - 0.55 * w)
        color = g.times(color, 1 - 0.42 * w * porous)
        p = g.world()
        if floor:
            pool = g.ramp(g.noise(p, 0.45, 3, 0.5), 0.47, 0.56) * up(g)
            rough = g.lerp(pool, rough * 0.7, 0.02)
            ripple = g.noise(p, 5.0, 2, 0.5)
            still = g.bump(ripple, 0.03, 0.01)
            normal = g.node("ShaderNodeMix", out=None, data_type="VECTOR")
            nx = g.bump(height, strength * 0.6, distance) if height is not None else g.normal()
            g.set(normal.inputs[0], pool)
            g.set(normal.inputs[4], nx)
            g.set(normal.inputs[5], still)
            normal = S(g, normal.outputs[1])
            color = g.mix(pool, color, g.times(color, 0.5))
            extra["Specular_IOR_Level"] = 0.6
        else:
            # A film of water with beads in it.
            beads = g.ramp(g.cells(p, 45, "SMOOTH_F1"), 0.45, 0.1)
            extra["Coat_Weight"] = 0.55 * w
            extra["Coat_Roughness"] = 0.12
            extra["Coat_Normal"] = g.bump(beads + g.noise(g.scale(p, 6, 6, 1.2), 1.0, 2) * 0.8, 0.35, 0.004)
    elif coat:
        extra["Coat_Weight"], extra["Coat_Roughness"] = coat, 0.1
    return g.principled(color, rough, metal, normal, **extra)


# ------------------------------------------------------------------ stone, brick and earth


@recipe("concrete", tone=(0.44, 0.415, 0.375))
@recipe("pier", "viaduct", tone=(0.37, 0.355, 0.33))
@recipe("coping", "stone", tone=(0.46, 0.43, 0.38), boards=False)
@recipe("arch_ring", tone=(0.42, 0.40, 0.36), boards=False)
@recipe("sleeper", tone=(0.2, 0.17, 0.14), boards=False)
@recipe("roofing", tone=(0.12, 0.125, 0.13), boards=False)
def concrete(g, tone, boards=True):
    v = spread(g)
    a = tex(g, "dirty_concrete", 2.6, v=v)
    # The detail at another scale hides the repeat.
    b = tex(g, "concrete_wall_006", 3.7, v=v)
    gray = g.gray(a) * 1.9 * (0.55 + g.gray(b) * 2.6)
    color = g.times(tuple(look.stone * c for c in tone), gray)
    height = g.gray(a)
    x, y, _ = g.split(v)
    if boards:
        # Lines and shades left by the timber the walls were cast in.
        row = y / 0.145
        shade = g.random(g.join(row.floor(), (x / 3.1).floor(), 1))
        edge = g.ramp((row.frac() - 0.5).abs(), 0.44, 0.5)
        side = g.ramp(g.split(g.normal())[2].abs(), 0.7, 0.3)
        grain = g.noise(g.join(x * 1.5, y * 40, 0), 1, 3)
        color = g.times(color, 1 + (shade - 0.5) * 0.22 * side - edge * side * 0.25)
        height = height + (shade * 0.5 - edge * 1.2 + grain * 0.4) * side
    run = streaks(g)
    color = g.mix(run * 0.62, color, g.times(color, (0.38, 0.35, 0.31)))
    big = g.noise(g.world(), 0.35, 4)
    color = g.times(color, g.ramp(big, 0.3, 0.7, 0.78, 1.14))
    moss = g.ramp(g.noise(g.world(), 2.2, 6, 0.7), 0.56, 0.72) * g.lerp(up(g), 0.25, 1.0) * (1 - corner(g, 0.35) * 0.75)
    color = g.mix(moss * 0.8, color, (0.075, 0.085, 0.03))
    color = g.times(color, g.lerp(corner(g, 0.6), 0.5, 1.0))
    return finish(g, color, 0.82, height, 0.5, 0.012)


@recipe("brick", name="red_brick_03", size=1.45, tone=(0.95, 0.72, 0.62))
@recipe("brick_vault", name="church_bricks_02", size=2.6, tone=(0.62, 0.5, 0.45))
@recipe("brick_soldier", name="red_brick_03", size=1.45, tone=(0.8, 0.62, 0.55))
def brick(g, name, size, tone):
    v = spread(g)
    c = tex(g, name, size, v=v)
    h = tex(g, name, size, "height", v=v)
    c = g.times(c, tone)
    soot = g.ramp(g.noise(g.world(), 0.3, 5, 0.6), 0.38, 0.68)
    c = g.mix(soot * 0.6, c, g.times(c, (0.42, 0.4, 0.42)))
    c = g.mix(streaks(g) * 0.7, c, g.times(c, 0.35))
    pale = g.ramp(g.noise(g.scale(g.world(), 1, 1, 0.5), 1.1, 6, 0.7), 0.62, 0.78)
    c = g.mix(pale * 0.35, c, (0.3, 0.27, 0.23))
    c = g.times(c, g.lerp(corner(g, 0.7), 0.42, 1.0))
    return finish(g, c, 0.8, h, 0.8, 0.02)


@recipe("paving", name="large_grey_tiles", size=3.4, tone=(1.0, 0.93, 0.83))
@recipe("paving_wet", name="large_grey_tiles", size=3.0, tone=(0.8, 0.8, 0.8), damp=True)
@recipe("setts", name="square_brick_paving", size=2.1, tone=(0.62, 0.62, 0.66), damp=True)
def paving(g, name, size, tone, damp=False):
    v = spread(g)
    c = tex(g, name, size, v=v)
    h = tex(g, name, size, "height", v=v)
    c = g.times(c, tone)
    p = g.world()
    worn = g.noise(p, 0.5, 5, 0.6)
    c = g.times(c, g.ramp(worn, 0.3, 0.7, 0.68, 1.15))
    c = g.times(c, g.lerp(corner(g, 0.7), 0.45, 1.0))
    if look.wet or not damp:
        if not look.wet:
            # Puddles left by a shower, with dark damp around them.
            n = g.noise(p, 0.42, 4, 0.55, 0.3)
            wet = g.ramp(n, 0.585, 0.63) * up(g)
            near = g.ramp(n, 0.5, 0.6) * up(g)
            c = g.times(c, 1 - near * 0.5)
            normal = g.bump(h * (1 - wet), 0.75, 0.018)
            return g.principled(c, g.lerp(wet, g.lerp(near, 0.78, 0.45), 0.03), 0.0, normal, Specular_IOR_Level=0.5)
        return finish(g, c, 0.55, h, 0.8, 0.02, floor=True)
    return g.principled(g.times(c, 0.7), 0.45, 0.0, g.bump(h, 0.7, 0.015))


@recipe("soil", tone=(0.055, 0.036, 0.022), scale=9)
@recipe("grass", tone=(0.07, 0.1, 0.022), scale=5)
def earth(g, tone, scale):
    n = g.noise(g.world(), scale, 8, 0.75)
    return finish(g, g.times(tone, g.ramp(n, 0.25, 0.75, 0.4, 1.7)), 0.95, n, 1.0, 0.05)


@recipe("rock", tone=(0.12, 0.115, 0.11))
@recipe("ground", tone=(0.13, 0.13, 0.085))
@recipe("far_land", tone=(0.1, 0.115, 0.09))
def rock(g, tone):
    p = g.world()
    n = g.noise(g.scale(p, 1, 1, 1.8), 0.06, 10, 0.68)
    c = g.times(tone, g.ramp(n, 0.3, 0.7, 0.45, 1.7))
    green = g.ramp(g.noise(p, 0.02, 8, 0.7), 0.42, 0.55) * g.ramp(g.split(g.normal())[2], 0.45, 0.8)
    return finish(g, g.mix(green * 0.8, c, (0.03, 0.045, 0.014)), 0.95, n, 1.0, 2.0)


@recipe("water")
def sea(g):
    p = g.world()
    far = g.node("ShaderNodeCameraData", out="View Distance")
    waves = g.noise(g.scale(p, 1, 0.45, 1), 0.22, 6, 0.62, 0.4)
    calm = g.ramp(far, 100, 1500, 0.9, 0.35)
    return g.principled((0.012, 0.022, 0.024), 0.09, 0.0, g.bump(waves, calm * 0.38, 0.5), Specular_IOR_Level=0.6)


# ------------------------------------------------------------------ steel, brass and paint


@recipe("steel_dark", paint=(0.034, 0.040, 0.045), rust=0.55)
@recipe("steel_plate", paint=(0.06, 0.075, 0.075), rust=0.5)
@recipe("steel_green", paint=(0.035, 0.105, 0.088), rust=0.42)
@recipe("frame", paint=(0.022, 0.026, 0.028), rust=0.3)
@recipe("rail_steel", paint=(0.055, 0.062, 0.066), rust=0.35)
@recipe("fan_frame", paint=(0.23, 0.235, 0.23), rust=0.3)
@recipe("door", paint=(0.05, 0.075, 0.07), rust=0.25)
@recipe("sign", paint=(0.028, 0.055, 0.052), rust=0.35)
@recipe("train_roof", paint=(0.07, 0.072, 0.075), rust=0.3)
def painted_steel(g, paint, rust):
    v = spread(g)
    flake = g.gray(tex(g, "rusty_metal_04", 1.7, v=v))  # pale where paint holds, dark where it has gone
    scratch = tex(g, "green_metal_rust", 2.3, v=v)
    color = g.times(tuple(c * 9 for c in paint), g.gray(scratch) * 1.25)
    tone = g.vary()
    color = g.times(color, 0.8 + tone * 0.4)
    p = g.world()
    patch = g.noise(p, 1.7, 6, 0.65)
    run = streaks(g, 1.6)
    crease = 1 - corner(g, 0.18)
    where = g.ramp(patch + run * 0.16 + crease * 0.2 - flake * 0.35, 0.62 - rust * 0.25, 0.72 - rust * 0.22)
    ochre = g.times(tex(g, "rust_coarse_01", 1.1, v=v), (0.75, 0.55, 0.45))
    color = g.mix(where, color, ochre)
    height = where * -0.6 + g.gray(scratch) * 0.6 + flake * 0.2
    return finish(g, color, g.lerp(where, 0.42, 0.88), height, 0.4, 0.004, porous=0.35)


@recipe("rail_head", color=(0.42, 0.4, 0.38), rough=0.28)
@recipe("aluminum", color=(0.62, 0.62, 0.6), rough=0.32)
@recipe("brass", color=(0.62, 0.38, 0.15), rough=0.3)
def bare_metal(g, color, rough):
    p = g.world()
    n = g.noise(p, 3.5, 7, 0.65)
    dull = g.ramp(n, 0.4, 0.68)
    crease = 1 - corner(g, 0.12)
    dull = (dull * 0.75 + crease * 0.6).clamp()
    c = g.mix(dull, color, g.times(color, (0.32, 0.30, 0.30)))
    return finish(g, c, g.lerp(dull, rough, rough + 0.3), n, 0.15, 0.002, metal=1.0, porous=0.2)


def _train_paint(g, color):
    v = g.object()
    x, y, z = g.split(v)
    c = g.times(color, 0.88 + g.noise(g.scale(v, 0.3, 0.3, 0.3), 1, 3) * 0.26)
    # Dirt blows up from the track and runs down from the window sills.
    low = g.ramp(z, 1.5, 0.45)
    run = g.ramp(g.noise(g.join(x, y * 6, z * 0.35), 1.0, 5, 0.6), 0.5, 0.75)
    smear = g.ramp(g.noise(g.join(x * 3, y * 0.5, z * 9), 1.0, 5, 0.65), 0.45, 0.8)
    dirt = (low * (0.35 + smear * 0.55) + run * 0.22 + smear * 0.1).clamp()
    c = g.mix(dirt, c, (0.028, 0.02, 0.017))
    seam = g.ramp((((y + 0.6) / 2.3).frac() - 0.5).abs(), 0.4965, 0.499) * g.ramp(z, 1.86, 1.84)
    c = g.times(c, 1 - seam * 0.7)
    dents = g.noise(g.scale(v, 0.8, 0.5, 0.9), 1.0, 2) * 3 + smear * 0.12 - seam * 0.6
    if look.wet:
        beads = g.ramp(g.cells(g.join(x * 40, y * 34, z * 26), 1.0, "SMOOTH_F1"), 0.42, 0.12)
        rivulets = g.noise(g.join(x * 14, y * 14, z * 1.4), 1.0, 3)
        film = g.bump(beads * 0.7 + rivulets, 0.5, 0.004)
        return g.principled(c, 0.32, 0.0, g.bump(dents, 0.2, 0.01), Coat_Weight=0.45, Coat_Roughness=0.06, Coat_Normal=film)
    return g.principled(c, g.lerp(dirt, 0.28, 0.75), 0.0, g.bump(dents, 0.2, 0.01), Coat_Weight=0.45, Coat_Roughness=0.12)


@recipe("train_red")
def train_red(g):
    return _train_paint(g, (0.30, 0.012, 0.012))


@recipe("train_cream")
def train_cream(g):
    return _train_paint(g, (0.42, 0.30, 0.15))


@recipe("train_glass")
def train_glass(g):
    """You see the riders through it, a little sky on it, and the rain."""
    v = g.object()
    x, y, z = g.split(v)
    if look.wet:
        beads = g.ramp(g.cells(g.join(x * 30, y * 30, z * 22), 1.0, "SMOOTH_F1"), 0.4, 0.1) + g.noise(g.join(x, y * 14, z * 1.8), 1.0, 3)
    else:
        beads = g.noise(v, 2.0, 2)
    normal = g.bump(beads, 0.25 if look.wet else 0.05, 0.004)
    fresnel = g.node("ShaderNodeFresnel", {"IOR": 1.45, "Normal": normal})
    clear = g.node("ShaderNodeBsdfTransparent", {0: (0.86, 0.84, 0.78)})
    shine = g.node("ShaderNodeBsdfGlossy", {"Color": (1, 1, 1), "Roughness": 0.03, "Normal": normal}, distribution="GGX")
    s = g.blend((fresnel * 0.9 + 0.02).clamp(), clear, shine)
    haze_ = g.node("ShaderNodeBsdfDiffuse", {0: (0.3, 0.26, 0.2)})
    return g.blend(0.04, s, haze_)


@recipe("rubber", color=(0.012, 0.012, 0.013), rough=0.5)
@recipe("seat", color=(0.035, 0.05, 0.045), rough=0.75)
@recipe("train_floor", color=(0.05, 0.045, 0.04), rough=0.6)
@recipe("train_wall", color=(0.52, 0.42, 0.28), rough=0.6)
@recipe("cable", color=(0.03, 0.032, 0.035), rough=0.4)
@recipe("counter", color=(0.24, 0.2, 0.16), rough=0.3)
@recipe("paper", color=(0.42, 0.34, 0.22), rough=0.8)
@recipe("enamel_green", color=(0.03, 0.09, 0.065), rough=0.25)
@recipe("enamel_blue", color=(0.03, 0.05, 0.11), rough=0.25)
@recipe("ceramic_small", color=(0.5, 0.46, 0.4), rough=0.2)
@recipe("orange", color=(0.72, 0.21, 0.012), rough=0.42)
@recipe("lemon", color=(0.7, 0.45, 0.03), rough=0.42)
@recipe("apple", color=(0.36, 0.03, 0.02), rough=0.3)
@recipe("leaf_solid", color=(0.05, 0.12, 0.02), rough=0.5)
@recipe("tile", color=(0.16, 0.24, 0.22), rough=0.25)
@recipe("cloth_dark", color=(0.02, 0.021, 0.026), rough=0.85)
@recipe("cloth_blue", color=(0.025, 0.04, 0.08), rough=0.85)
@recipe("cloth_tan", color=(0.17, 0.115, 0.065), rough=0.85)
@recipe("cloth_rust", color=(0.16, 0.05, 0.025), rough=0.85)
@recipe("hair", color=(0.012, 0.01, 0.01), rough=0.6)
@recipe("skin", color=(0.33, 0.16, 0.09), rough=0.5)
def plain(g, color, rough):
    n = g.noise(g.world(), 5, 5, 0.6)
    c = g.times(color, 0.72 + n * 0.38 + g.vary() * 0.2)
    return g.principled(c, rough * (1 - 0.35 * look.wet), 0.0, None)


# ------------------------------------------------------------------ ceramic


@recipe("ceramic")
def ceramic(g):
    """White glaze in cast lengths, with hairline cracks and brown runs below the joints."""
    v = g.uv()
    u, l, _ = g.split(v)
    p = g.world()
    joint = g.ramp(((l / 2.4).frac() - 0.5).abs(), 0.4935, 0.4975)
    stave = g.ramp(((u / 1.12).frac() - 0.5).abs(), 0.491, 0.496) * 0.55
    piece = g.random(g.join((l / 2.4 + 0.5).floor(), (u / 1.12 + 0.5).floor(), 3))
    c = g.times((0.52, 0.495, 0.445), 0.8 + piece * 0.24)
    c = g.times(c, 0.84 + g.noise(p, 0.9, 5) * 0.32)
    crack = g.ramp(g.cells(g.vmath("ADD", p, g.times(g.node("ShaderNodeTexNoise", {"Vector": p, "Scale": 3.0}, out="Color"), 0.3)), 2.6, "DISTANCE_TO_EDGE"), 0.02, 0.004)
    crack = crack * g.ramp(g.noise(p, 0.7, 3), 0.46, 0.6)
    near = g.ramp(((l / 2.4).frac() - 0.5).abs(), 0.36, 0.5)
    stain = near * g.ramp(g.noise(g.scale(p, 5, 5, 0.7), 1.0, 5), 0.42, 0.72) + streaks(g, 1.4) * 0.45
    c = g.mix((stain * 0.7).clamp(), c, (0.16, 0.10, 0.055))
    c = g.mix((joint + stave).clamp() * 0.85, c, (0.06, 0.05, 0.04))
    c = g.mix(crack * 0.45, c, (0.09, 0.07, 0.055))
    c = g.times(c, g.lerp(corner(g, 0.4), 0.45, 1.0))
    height = (joint + stave) * -1.0 + g.noise(p, 1.6, 3) * 0.5
    rough = 0.16 + stain * 0.3
    normal = g.bump(height, 0.4, 0.012)
    if look.wet:
        film = g.bump(g.ramp(g.cells(p, 38, "SMOOTH_F1"), 0.45, 0.12) + g.noise(g.scale(p, 5, 5, 1.3), 1.0, 2), 0.3, 0.004)
        return g.principled(g.times(c, 0.85), rough, 0.0, normal, Coat_Weight=1.0, Coat_Roughness=0.04, Coat_Normal=film)
    return g.principled(c, rough, 0.0, normal, Coat_Weight=0.8, Coat_Roughness=0.07)


# ------------------------------------------------------------------ glass and light


def _rooms(g, lit, bright, tint=(1.0, 0.72, 0.42)):
    r = g.vary()
    u, v, _ = g.split(g.uv())
    cell = (r * 997).frac() * 24
    cx, cy = g.math("MODULO", cell.floor(), 6), (cell / 6).floor()
    sheet = g.image(rooms.sheet(), g.join((cx + u * 0.97 + 0.015) / 6, 1 - (cy + 1 - (v * 0.97 + 0.015)) / 4, 0), box=False)
    on = (r * 313).frac() < lit
    power = 0.55 + (r * 71).frac() * 0.8
    c = g.times(sheet, tint)
    # Grime gathers in the corners of the glass.
    edge = g.ramp((u - 0.5).abs().max((v - 0.5).abs()), 0.36, 0.52)
    dirt = (edge * 0.55 + g.noise(g.world(), 3.0, 5) * 0.5 - 0.2).clamp()
    return c, on * power * bright * look.lamps * (1 - dirt * 0.75), dirt


@recipe("window", lit=0.5, bright=2.6, glows=True)
@recipe("window_shop", lit=0.8, bright=3.0, glows=True)
@recipe("window_bath", lit=1.0, bright=3.4, tint=(1.0, 0.66, 0.36), glows=True)
@recipe("window_home", lit=0.42, bright=2.2, glows=True)
@recipe("window_lit", lit=1.0, bright=3.6, tint=(1.0, 0.75, 0.42), glows=True)
def window(g, lit, bright, tint=(1.0, 0.7, 0.4)):
    c, power, dirt = _rooms(g, lit, bright, tint)
    p = g.world()
    wobble = g.noise(p, 1.4, 2) + (g.noise(g.scale(p, 9, 9, 1.4), 1.0, 2) * 0.5 if look.wet else 0)
    return g.principled(g.mix(dirt, (0.012, 0.015, 0.017), (0.07, 0.06, 0.045)), g.lerp(dirt, 0.05, 0.45), 0.0, g.bump(wobble, 0.12, 0.02), Emission_Color=c, Emission_Strength=power, Specular_IOR_Level=0.7)


@recipe("lamp", color=(1.0, 0.62, 0.27), power=26, glows=True)
@recipe("lamp_train", color=(1.0, 0.72, 0.38), power=9, glows=True)
@recipe("headlamp", color=(1.0, 0.86, 0.6), power=30, glows=True)
@recipe("tail_lamp", color=(1.0, 0.06, 0.02), power=26, glows=True)
def light(g, color, power):
    return g.emit(color, power * look.lamps)


@recipe("solar")
def solar(g):
    """Thin amber glass. Each pane has its own tint, and dust along its lower edge."""
    r = g.vary()
    u, v, _ = g.split(g.uv())
    edge = g.ramp((u - 0.5).abs().max((v - 0.5).abs()), 0.40, 0.5)
    dust = (edge * 0.5 + g.noise(g.world(), 0.8, 6, 0.65) * 0.7 - 0.2).clamp()
    amber = g.mix(r, (1.0, 0.54, 0.22), (1.0, 0.76, 0.48))
    amber = g.mix(0.6 * look.wet, amber, (0.62, 0.70, 0.62))  # rain and cloud take the gold out of it
    clear = g.node("ShaderNodeBsdfTransparent", {0: g.times(amber, 0.62 + r * 0.25)})
    soft = g.node("ShaderNodeBsdfTranslucent", {0: g.times(amber, 0.9)})
    skin = g.principled(g.times(amber, 0.35), 0.18, 0.0, g.bump(g.noise(g.world(), 0.7, 2) + r, 0.15, 0.1))
    s = g.blend(0.34 + dust * 0.4, clear, soft)
    return g.blend(0.14, s, skin)


# ------------------------------------------------------------------ cloth, timber and leaves


@recipe("awning", color=(0.36, 0.016, 0.014))
@recipe("awning_dark", color=(0.10, 0.075, 0.045))
@recipe("awning_cloth", color=(0.42, 0.33, 0.2))
def awning(g, color):
    v = spread(g)
    weave = g.gray(tex(g, "denim_fabric_03", 0.7, v=v))
    p = g.world()
    stain = g.noise(p, 1.3, 6, 0.65)
    c = g.times(color, weave * 4.2 * (0.55 + stain * 0.9))
    c = g.mix(g.ramp(stain, 0.55, 0.8) * 0.5, c, g.times(c, 0.3))
    n = g.bump(weave + stain * 2.5, 0.4, 0.01)
    face = g.principled(c, 0.35 if look.wet else 0.8, 0.0, n, Coat_Weight=0.6 * look.wet, Coat_Roughness=0.08)
    return g.blend(0.32, face, g.node("ShaderNodeBsdfTranslucent", {0: g.times(c, 1.6)}))


@recipe("timber", tone=(1.0, 0.85, 0.72))
def timber(g, tone):
    v = spread(g)
    c = g.times(tex(g, "weathered_planks", 1.5, v=v), tone)
    c = g.times(c, 0.7 + g.vary() * 0.7)
    return finish(g, g.times(c, g.lerp(corner(g, 0.3), 0.5, 1.0)), 0.75, tex(g, "weathered_planks", 1.5, "height", v=v), 0.5, 0.008)


@recipe("bark")
def bark(g):
    c = tex(g, "bark_brown_02", 0.6, v=g.uv())
    return finish(g, g.times(c, 0.8), 0.9, tex(g, "bark_brown_02", 0.6, "height", v=g.uv()), 0.8, 0.01)


@recipe("leaf_citrus", young=(0.11, 0.16, 0.018), old=(0.022, 0.062, 0.014))
@recipe("leaf_tree", young=(0.13, 0.15, 0.02), old=(0.03, 0.06, 0.014))
@recipe("leaf_shrub", young=(0.10, 0.13, 0.026), old=(0.028, 0.055, 0.018))
@recipe("leaf_vine", young=(0.12, 0.14, 0.02), old=(0.028, 0.058, 0.014))
@recipe("far_leaf", young=(0.07, 0.09, 0.02), old=(0.03, 0.05, 0.016))
@recipe("petal_pink", young=(0.55, 0.12, 0.2), old=(0.4, 0.05, 0.14))
def leaf(g, young, old):
    r = g.attribute("vary")
    u, v, _ = g.split(g.uv())
    c = g.mix(r * r, old, young)
    rib = g.ramp((u - 0.5).abs(), 0.06, 0.0)
    c = g.mix(rib * 0.35, c, g.times(young, 1.3))
    back = g.node("ShaderNodeBsdfTranslucent", {0: g.times(c, (2.2, 2.0, 0.9))})
    return g.blend(0.36, g.principled(c, 0.38, 0.0, None), back)


# ------------------------------------------------------------------ the far city


@recipe("far_concrete", tone=(0.38, 0.35, 0.31), lit=0.16, glows=False)
@recipe("far_stone", tone=(0.075, 0.08, 0.085), lit=0.2, glows=False)
def far_wall(g, tone, lit):
    """A wall with floors and windows drawn in, for blocks more than a street away."""
    v = spread(g)
    u, z, _ = g.split(v)
    side = g.ramp(g.split(g.normal())[2].abs(), 0.5, 0.2)
    r = g.attribute("vary")
    gap = 2.3 + (r * 17).frac() * 1.4
    fu, fz = (u / gap).frac(), (z / 3.2).frac()
    w = 0.2 + (r * 53).frac() * 0.12
    pane_ = g.ramp((fu - 0.5).abs(), w + 0.01, w) * g.ramp((fz - 0.52).abs(), 0.29, 0.28) * side
    bars = ((fu - 0.5).abs() < 0.012).max(((fz - 0.58).abs() < 0.012))
    pane_ = pane_ * (1 - bars * 0.8)
    who = g.random(g.join((u / gap).floor(), (z / 3.2).floor(), r * 91))
    on = pane_ * (who < lit) * (0.35 + (who * 77).frac() * 0.9)
    c = g.times(tone, 0.7 + r * 0.55 + (g.noise(g.world(), 0.25, 5) - 0.5) * 0.8)
    c = g.mix(streaks(g, 0.35) * 0.55, c, g.times(c, 0.4))
    ledge = g.ramp((fz - 0.02).abs(), 0.05, 0.02) * side
    c = g.times(c, 1 + ledge * 0.35)
    c = g.mix(pane_, c, (0.015, 0.018, 0.02))
    glow = g.mix((who * 31).frac(), (1.0, 0.36, 0.08), (1.0, 0.52, 0.17))
    return g.principled(c, g.lerp(pane_, 0.8, 0.15), 0.0, None, Emission_Color=glow, Emission_Strength=on * 1.2 * look.lamps)


@recipe("far_roof")
def far_roof(g):
    c = g.times((0.13, 0.135, 0.14), 0.6 + g.noise(g.world(), 0.4, 5) * 0.9)
    return finish(g, c, 0.7)


@recipe("bath_water")
def bath_water(g):
    p = g.world()
    n = g.noise(p, 2.2, 4, 0.55, 0.6)
    return g.principled((0.02, 0.05, 0.042), 0.05, 0.0, g.bump(n, 0.45, 0.04), Emission_Color=(1.0, 0.42, 0.14), Emission_Strength=0.10 * look.lamps)


# ------------------------------------------------------------------ Pim and Pom


def _drops(g, scale=260):
    v = g.object()
    return g.bump(g.ramp(g.cells(v, scale, "SMOOTH_F1"), 0.42, 0.1), 0.5, 0.0012) if look.wet else None


@recipe("pim_glove", color=(0.014, 0.0135, 0.016), scale=0.09)
@recipe("pim_glove_light", color=(0.034, 0.031, 0.034), scale=0.09)
def leather(g, color, scale):
    v = g.object()
    grain = g.gray(g.image(texture("brown_leather"), g.scale(v, 1 / scale)))
    fold = g.noise(v, 30, 5, 0.6)
    c = g.times(color, 0.6 + fold * 0.8)
    wear = g.ramp(g.noise(v, 55, 5, 0.7), 0.58, 0.75)
    c = g.mix(wear * 0.5, c, (0.13, 0.095, 0.07))
    return g.principled(c, 0.42, 0.0, g.bump(grain * 1.2 + fold * 1.6, 0.6, 0.0022), Coat_Weight=0.5 * look.wet, Coat_Roughness=0.08, Coat_Normal=_drops(g))


@recipe("pim_cream")
def porcelain(g):
    """Pom's face: painted porcelain with a fine craze."""
    v = g.object()
    c = g.times((0.60, 0.50, 0.40), 0.82 + g.noise(v, 28, 5) * 0.3)
    craze = g.ramp(g.cells(v, 62, "DISTANCE_TO_EDGE"), 0.03, 0.0) * g.ramp(g.noise(v, 20, 3), 0.5, 0.62)
    c = g.mix(craze * 0.35, c, (0.2, 0.13, 0.09))
    c = g.times(c, g.lerp(corner(g, 0.012), 0.45, 1.0))
    return g.principled(c, 0.34, 0.0, g.bump(g.noise(v, 90, 3), 0.1, 0.001), Coat_Weight=0.7, Coat_Roughness=0.08, Coat_Normal=_drops(g, 200), Subsurface_Weight=0.08, Subsurface_Radius=(0.006, 0.003, 0.002))


@recipe("pim_brow", color=(0.018, 0.030, 0.42), rough=0.35)
@recipe("pim_iris", color=(0.50, 0.20, 0.02), rough=0.1)
@recipe("pim_ink", color=(0.008, 0.007, 0.010), rough=0.25)
@recipe("pim_mouth", color=(0.16, 0.012, 0.018), rough=0.3)
@recipe("pim_ceramic", color=(0.62, 0.58, 0.5), rough=0.12)
def enamel(g, color, rough):
    return g.principled(color, rough, 0.0, None, Coat_Weight=0.6, Coat_Roughness=0.05)


@recipe("pim_skin", tone=(0.40, 0.175, 0.088))
@recipe("pim_nail", tone=(0.46, 0.25, 0.16))
def skin(g, tone):
    v = g.object()
    c = g.times(tone, 0.8 + g.noise(v, 24, 5) * 0.4)
    pores = g.cells(v, 900)
    return g.principled(c, 0.42, 0.0, g.bump(pores + g.noise(v, 70, 4) * 2, 0.25, 0.0008), Subsurface_Weight=0.12, Subsurface_Radius=(0.012, 0.004, 0.002), Coat_Weight=0.5 * look.wet, Coat_Roughness=0.08, Coat_Normal=_drops(g, 170))


@recipe("pim_harlequin", color=None)
@recipe("pim_jacket", color=(0.075, 0.068, 0.074))
@recipe("pim_indigo", color=(0.022, 0.024, 0.085))
def cloth(g, color):
    v = g.uv()
    x, y, _ = g.split(v)
    if color is None:
        a = ((x.frac() - 0.5).abs() + (y.frac() - 0.5).abs())
        seam = g.ramp((a - 0.5).abs(), 0.03, 0.012)
        c = g.mix(g.ramp(a, 0.495, 0.505), (0.50, 0.40, 0.28), (0.018, 0.016, 0.024))
        c = g.mix(seam * 0.5, c, (0.2, 0.16, 0.12))
    else:
        c, seam = color, None
    o = g.object()
    weave = g.gray(g.image(texture("denim_fabric_03"), g.scale(o, 1 / 0.10)))
    c = g.times(c, 0.35 + weave * 5.2)
    c = g.times(c, 0.75 + g.noise(o, 18, 5) * 0.5)
    h = weave * 1.4 + g.noise(o, 26, 4) * 1.6 + (seam * 0.6 if seam else 0)
    return g.principled(c, 0.7 - 0.3 * look.wet, 0.0, g.bump(h, 0.6, 0.003), Coat_Weight=0.35 * look.wet, Coat_Roughness=0.15, Coat_Normal=_drops(g, 240), Sheen_Weight=0.2)


@recipe("pim_brass", color=(0.55, 0.34, 0.14))
@recipe("pim_steel", color=(0.12, 0.12, 0.13))
def small_metal(g, color):
    v = g.object()
    n = g.noise(v, 60, 5, 0.6)
    return g.principled(g.times(color, 0.5 + n), 0.3 + n * 0.2, 1.0, g.bump(n, 0.2, 0.001))


@recipe("rope")
def rope(g):
    """Laid cable: strands wind around it."""
    u, l, _ = g.split(g.uv())
    twist = ((u / 0.0134 + l / 0.045).frac() - 0.5).abs()
    c = g.times((0.022, 0.022, 0.026), 0.4 + twist * 1.6)
    return g.principled(c, 0.4, 0.3, g.bump(twist * -1.0, 1.0, 0.004), Coat_Weight=0.6 * look.wet, Coat_Roughness=0.1)
