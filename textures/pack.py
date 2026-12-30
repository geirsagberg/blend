# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11.3", "numpy", "opencv-python-headless"]
# ///
"""Fetches CC0 materials and skies from Poly Haven, makes a few materials of its own, and packs them for the game. Run with `bun run textures [names]`.

A material becomes two pictures. `<name>.avif` is its color divided by its own average, so the game can tint it to any
color. `<name>-relief.avif` holds the normal in red and green and the roughness in blue. A sky becomes one picture of the half
above the horizon, stored as the square root of its light so that bright clouds survive.
"""

import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).parent
MATERIALS = {
    "concrete": "concrete_layers_02",
    "render": "plastered_wall_04",
    "paving": "large_grey_tiles",
    "slabs": "granite_tile",
    "brick": "red_brick_03",
    "paint": "green_metal_rust",
    "rust": "rusty_metal_04",
    "wood": "weathered_planks",
    "cloth": "denim_fabric",
    "leather": "brown_leather",
    "boards": "wood_textured_concrete",
    "ashlar": "seaworn_sandstone_brick",
    "peeling": "peeling_painted_wall",
    "setts": "square_cobblestone",
    "corrugated": "corrugated_iron_02",
    "glaze": "long_white_tiles",
    "rubber": "rubberized_track",
    "grate": "metal_grate_rusty",
    "tread": "anti_skid_tiles",
    "cliff": "marble_cliff_05",
}
# What peels off these has another color than what stays, which would look wrong under any other tint.
GRAY = {"peeling"}
# The bright chips of these would show as the same spots on every wall.
CHIPPED = {"wood"}
SKIES = {
    "storm": "overcast_soil_puresky",
    "afternoon": "table_mountain_2_puresky",
    "dusk": "belfast_sunset_puresky",
    "ebb": "citrus_orchard_puresky",
    "lilac": "citrus_orchard_road_puresky",
    "spray": "evening_road_01_puresky",
    "harvest": "kloppenheim_06_puresky",
}
# How some skies are developed to look like their paintings.
GRADES = {
    "ebb": {"sun": (0.704, 15.4), "up": 9, "average": (0.857, 0.736, 1.347), "shade": (0.8, 0.82, 1.25), "lit": (2.1, 0.95, 0.42), "tint": 0.55, "even": 0.75, "punch": 1.35, "glow": 0.5},
    "lilac": {"sun": (0.579, 3.6), "up": 10, "average": (1.102, 0.689, 1.126), "shade": (1.0, 0.88, 1.2), "lit": (2.4, 0.9, 0.36), "tint": 0.45, "even": 0.7, "punch": 1.35, "glow": 1.4},
    # Bring the photo's bright opening down to the game's sun height, without painting a separate halo elsewhere.
    "spray": {"sun": (0.603, 16.4), "up": 12, "average": (0.656, 0.762, 1.504), "shade": (0.5, 0.8, 1.5), "lit": (1.7, 0.95, 0.45), "tint": 1.25, "even": 1, "punch": 1.8, "glow": 0, "halo": 0},
}
# The brightest light a sky can hold. The sun itself is a lamp in the game.
SKY_RANGE = 8.0


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"})) as reply:
        return reply.read()


def picture(data, flags=cv2.IMREAD_COLOR):
    return cv2.imdecode(np.frombuffer(data, np.uint8), flags)[..., ::-1]


def save(name, pixels, quality):
    path = HERE / f"{name}.avif"
    Image.fromarray(np.clip(pixels, 0, 255).astype(np.uint8)).save(path, quality=quality, subsampling="4:4:4", speed=4)
    return path.stat().st_size // 1024


def pack_material(name, source):
    files = json.loads(get(f"https://api.polyhaven.com/files/{source}"))
    size = json.loads(get(f"https://api.polyhaven.com/info/{source}"))["dimensions"][0] / 1000
    color, normal, rough = (picture(get(files[kind]["1k"]["jpg"]["url"])).astype(float) for kind in ("Diffuse", "nor_gl", "Rough"))
    linear = (color / 255) ** 2.2
    if name in GRAY:
        linear = np.repeat(linear.mean(axis=2, keepdims=True), 3, axis=2)
    if name in CHIPPED:
        level, usual = linear.mean(axis=2, keepdims=True), np.median(linear, axis=(0, 1))
        over = np.maximum(level / usual.mean() - 1.15, 0)
        calm = usual * (1.15 + 0.15 * np.tanh(over))
        linear = np.where(over > 0, calm + (linear - calm) * np.exp(-3 * over) * 0.6, linear)
    even = linear / linear.mean(axis=(0, 1)) * 0.25
    kb = save(name, 255 * even ** (1 / 2.2), 62)
    kb += save(f"{name}-relief", np.dstack([normal[..., 0], normal[..., 1], rough[..., 0]]), 66)
    return f"{name}: {kb} kB, one tile is {size:g} m, average color {[round(float(c), 3) for c in linear.mean(axis=(0, 1))]}, roughness {rough.mean() / 255:.2f}"


def grade(light, sun, up, average, shade, lit, tint, even, punch, glow, halo=0):
    """Develops a photographed sky. Its dark parts are toned towards `shade` and its bright ones towards `lit`, more so around the sun.
    `sun` is the spot of the photo that faces the sun of the game, around and up, and `up` is how high it stands there. `tint` is how
    much of its own color stays, `even` how much of the difference between its dark and bright sides goes, and `punch` how hard the
    clouds stand out. `glow` is how much brighter it gets around the sun, `halo` how much orange light lies close around a sun that the photo
    does not have, and `average` the color of the light it gives."""
    high, wide = light.shape[:2]
    height = 90 - 90 * (np.arange(high) + 0.5) / (high - 8)
    row = (90 - np.interp(height, [0, up, 90], [0, sun[1], 90])) / 90 * (high - 8) - 0.5
    light = cv2.remap(light.astype(np.float32), *np.meshgrid(np.arange(wide, dtype=np.float32), row.astype(np.float32)), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).clip(0)
    level = np.log(light.mean(axis=2).clip(1e-4)).astype(np.float32)
    broad = cv2.GaussianBlur(np.pad(level, ((0, 0), (600, 600)), "wrap"), (0, 0), 160)[:, 600:-600]
    fine, broad = level - broad, broad - broad.mean()
    off = ((np.arange(wide) + 0.5) / wide - sun[0] + 0.5) % 1 * 360 - 180
    near = np.exp(-((height.clip(0) / 16) ** 2))[:, None] * np.exp(-((off / 50) ** 2))
    level = (1 - even) * broad + punch * fine
    bright = step(-0.5, 1.1, level + near)[..., None]
    own = light / light.mean(axis=2, keepdims=True).clip(1e-4)
    out = np.exp(level + glow * near)[..., None] * (1 + (own - 1) * tint) * (np.array(shade) * (1 - bright) + np.array(lit) * bright)
    out = out.clip(0) / out.mean(axis=(0, 1)) * average
    away = np.hypot(height[:, None] - up, off)
    warm = halo * (0.7 * np.exp(-away / 3) + 0.3 * np.exp(-away / 12))[..., None]
    return out * (1 - warm) + np.array([3.4, 1.25, 0.2]) * warm


def pack_sky(name, source):
    files = json.loads(get(f"https://api.polyhaven.com/files/{source}"))
    light = picture(get(files["hdri"]["4k"]["hdr"]["url"]), cv2.IMREAD_UNCHANGED).astype(float)
    high, wide = light.shape[:2]
    level = light.mean(axis=2)
    y, x = np.unravel_index(cv2.GaussianBlur(level, (0, 0), 6).argmax(), level.shape)
    half = light[: high // 2 + 8]
    if name in GRADES:
        half = grade(half, **GRADES[name])
    average = float(half.mean())
    kb = save(f"sky-{name}", 255 * np.sqrt(np.clip(half / average / SKY_RANGE, 0, 1)), 70)
    return f"sky-{name}: {kb} kB, brightest at {(x + 0.5) / wide:.3f} around and {90 - 180 * (y + 0.5) / high:.0f} degrees up"


SIZE = 1024


def cloud(seed, coarse, fine, slope=1.6):
    """Noise that repeats, between 0 and 1, with waves from `coarse` to `fine` per tile."""
    f = np.fft.fftfreq(SIZE, 1 / SIZE)
    k = np.hypot(*np.meshgrid(f, f))
    keep = np.where((k >= coarse) & (k <= fine), np.maximum(k, 1) ** -slope, 0)
    n = np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).normal(size=(SIZE, SIZE))) * keep).real
    return np.clip(n / n.std() / 5 + 0.5, 0, 1)


def cells(seed, count):
    """How far every spot is from the border between the two nearest of `count` spread-out points, in tiles."""
    rng = np.random.default_rng(seed)
    points = rng.random((1, 2))
    while len(points) < count:
        # Of a few tries, the one farthest from the others keeps the cells even.
        tries = rng.random((12, 2))
        apart = np.abs(tries[:, None] - points[None])
        points = np.vstack([points, tries[np.hypot(*np.minimum(apart, 1 - apart).T).min(axis=0).argmax()]])
    points = np.concatenate([points + (x, y) for x in (-1, 0, 1) for y in (-1, 0, 1)])
    points = points[((points > -0.2) & (points < 1.2)).all(axis=1)]
    half = SIZE // 2
    x, y = [(np.mgrid[0:half, 0:half][1 - i] / half + (cloud(seed + 1 + i, 3, 24)[::2, ::2] - 0.5) * 0.05).astype(np.float32) for i in (0, 1)]
    first, second = np.full((half, half), 9, np.float32), np.full((half, half), 9, np.float32)
    for px, py in points.astype(np.float32):
        d = np.hypot(x - px, y - py)
        second = np.where(d < first, first, np.minimum(second, d))
        first = np.minimum(first, d)
    return cv2.resize(second - first, (SIZE, SIZE), interpolation=cv2.INTER_CUBIC)


def step(low, high, v):
    t = np.clip((v - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def pack_pores():
    """30 cm of sand and air pockets in concrete. RG holds the normal, B roughness and A grain."""
    sand = cloud(31, 55, 240, 0.65)[::2, ::2] - 0.5
    stone = cloud(32, 18, 96, 1)[::2, ::2] - 0.5
    pits = step(0.78, 0.98, cloud(33, 24, 120, 1)[::2, ::2] + 0.18 * sand)
    height = 0.24 * sand + 0.28 * stone - 0.55 * pits
    x, y = [np.roll(height, 1, a) - np.roll(height, -1, a) for a in (1, 0)]
    length = np.sqrt(1 + x * x + y * y)
    rough = 0.5 - 0.35 * stone + 0.3 * pits
    grain = 0.51 + 0.36 * sand + 0.18 * stone - 0.39 * pits
    kb = save("pores", 255 * np.dstack([0.5 + 0.5 * x / length, 0.5 - 0.5 * y / length, rough, grain]), 65)
    return f"pores: {kb} kB, made here"


def crackle():
    """Old glaze: a net of fine brown cracks, finer cracks within it, and dirt that has settled along them."""
    wide, thin = cells(4, 70), cells(9, 420)
    crack = np.maximum(step(0.0045, 0.001, wide), 0.55 * step(0.0028, 0.0008, thin) * step(0.4, 0.6, cloud(3, 1, 6)))
    dirt = step(0.05, 0, wide) * cloud(5, 2, 40) * 0.5 + step(0.5, 0.85, cloud(6, 1, 30)) * 0.5
    tone = (0.86 + 0.28 * cloud(7, 1, 60)) * (1 - 0.45 * dirt)
    color = tone[..., None] * (1 - crack[..., None] * np.array([0.62, 0.76, 0.9])) * (1 - dirt[..., None] * np.array([0, 0.06, 0.16]))
    return color, -1.6 * crack + 1.2 * cloud(8, 1, 8), 0.5 + 0.3 * dirt + 0.3 * crack


def craze():
    """The glaze of cups and bowls: a net of fine, pale hairlines."""
    wide, thin = cells(4, 70), cells(9, 420)
    crack = np.maximum(0.9 * step(0.0065, 0.0015, wide), 0.35 * step(0.0028, 0.0008, thin))
    return (1.0 + 0.06 * (cloud(7, 2, 12) - 0.5))[..., None] * (1 - crack[..., None] * np.array([0.5, 0.62, 0.74])), -0.5 * crack, 0.6 + 0.1 * crack


def canvas():
    """Heavy cloth that has hung in the rain for years: creases, a coarse weave, and grime with darker rims."""
    ridge = lambda seed, a, b: 1 - np.abs(cloud(seed, a, b, 1.9) * 2 - 1)
    crease = 0.75 * step(0.5, 1, ridge(21, 1, 5)) ** 2 + 0.25 * step(0.6, 1, ridge(22, 3, 11)) ** 2
    stain = cloud(23, 1, 40, 1.7)
    rim = step(0.05, 0, np.abs(stain - 0.56)) * 0.5
    grime = step(0.42, 0.7, stain) * 0.62 + rim * 0.3 + step(0.55, 0.9, cloud(24, 6, 90, 1.2)) * 0.35
    y, x = np.mgrid[0:SIZE, 0:SIZE] / SIZE
    weave = np.sin(2 * np.pi * 170 * x) * np.sin(2 * np.pi * 170 * y)
    tone = (1.05 + 0.5 * crease) * (1 - np.clip(grime, 0, 0.82)) * (1 + 0.06 * weave)
    return tone[..., None] * (1 - 0.12 * grime[..., None] * np.array([0, 0.4, 1])), 9 * crease + 3 * cloud(25, 1, 9, 2) + 0.025 * weave, 0.42 + 0.35 * step(0.35, 0.65, cloud(26, 2, 30))


def pack_dial():
    """Six faces of a gauge, three across: five of pressure, with the hand from rest to near the red, and one that shows where a cage is.
    `dial` in `models/steam.py` picks one. All of it lies behind glass, so the relief is flat, and only greasy fingers dull the shine."""
    cell, fine = 384, 4
    paper, ink, red = (206, 198, 176), (24, 21, 24), (150, 26, 20)
    sheet = Image.new("RGB", (3 * cell, 2 * cell), paper)
    for n, share in enumerate((0, 0.3, 0.46, 0.6, 0.72, 0.35)):
        face = Image.new("RGB", (cell * fine, cell * fine), paper)
        draw, mid = ImageDraw.Draw(face), cell * fine / 2
        spot = lambda s, k, off=0: tuple(mid + mid * v for v in (k * np.sin(s) + off * np.cos(s), -k * np.cos(s) + off * np.sin(s)))
        write = lambda s, k, words, size, color=ink: draw.text(spot(s, k), words, color, ImageFont.load_default(size * fine), anchor="mm")
        round_ = lambda k, **how: draw.ellipse([mid - mid * k, mid - mid * k, mid + mid * k, mid + mid * k], **how)
        lift = n == 5
        first, last = (-np.pi / 2, np.pi / 2) if lift else (-np.pi * 0.75, np.pi * 0.75)
        at = lambda v: first + (last - first) * v
        arc = lambda k, a, b, color, wide: draw.arc([mid - mid * k, mid - mid * k, mid + mid * k, mid + mid * k], np.degrees(at(a)) - 90, np.degrees(at(b)) - 90, color, round(wide * mid))
        if not lift:
            arc(0.885, 0.8, 1, red, 0.075)
        arc(0.89, 0, 1, ink, 0.012)
        steps = 10 if lift else 50
        for i in range(steps + 1):
            big = lift or i % 5 == 0
            draw.line([spot(at(i / steps), 0.885), spot(at(i / steps), 0.76 if big else 0.82)], ink, round((0.024 if big else 0.011) * mid))
        if lift:
            write(at(0) - 0.32, 0.66, "YARD", 22)
            write(at(1) + 0.32, 0.66, "COURT", 22)
            write(0, 0.42, "CAGE", 24)
        else:
            for i in range(0, 11, 2):
                write(at(i / 10), 0.61, str(i), 38, red if i > 8 else ink)
            draw.line([spot(at(0.8), 0.93), spot(at(0.8), 0.70)], red, round(0.03 * mid))
            write(np.pi, 0.46, "BAR", 28)
            write(np.pi, 0.74, "SALTCOURT", 17)
        # The hand stands off the paper, so it throws a soft shadow. Its tail balances it around a brass hub.
        hand = [spot(at(share), k, off) for k, off in ((0.8, 0), (0.1, 0.036), (-0.12, 0.024), (-0.27, 0.05), (-0.27, -0.05), (-0.12, -0.024), (0.1, -0.036))]
        shade = Image.new("L", face.size, 0)
        ImageDraw.Draw(shade).polygon([(x + 0.02 * mid, y + 0.035 * mid) for x, y in hand], 150)
        ImageDraw.Draw(shade).ellipse([mid * 0.91, mid * 0.93, mid * 1.13, mid * 1.15], 150)
        face.paste((60, 52, 44), mask=shade.filter(ImageFilter.GaussianBlur(0.015 * mid)))
        draw.polygon(hand, ink)
        for k, color in ((0.1, (70, 48, 20)), (0.085, (158, 116, 56)), (0.035, (92, 64, 28))):
            round_(k, fill=color)
        sheet.paste(face.resize((cell, cell), Image.LANCZOS), (n % 3 * cell, n // 3 * cell))
    # The rim of the case shades the paper, damp has browned it, and dust sits in the corner under the glass.
    y, x = np.mgrid[0 : 2 * cell, 0 : 3 * cell]
    out = np.hypot(x % cell - cell / 2, y % cell - cell / 2) / (cell / 2)
    foxed = cv2.resize(cloud(41, 3, 60), (3 * cell, 2 * cell))
    age = (1 - 0.5 * step(0.78, 1.0, out))[..., None] * (1 - (step(0.45, 1, foxed) * 0.16 + step(0.6, 1, out) * 0.12)[..., None] * np.array([0.5, 0.8, 1.3]))
    kb = save("dial", np.asarray(sheet) * age, 70)
    smear = cv2.resize(cloud(42, 2, 30), (3 * cell // 2, cell))
    flat = np.full_like(smear, 127.5)
    kb += save("dial-relief", np.dstack([flat, flat, 255 * (0.05 + 0.16 * step(0.5, 0.9, smear))]), 60)
    kb += save("dial-metal", np.zeros((16, 16, 3)), 60)
    return f"dial: {kb} kB, made here"


def pack_sign():
    """The old advertisement for the baths, 1024 by 1776 for 5.1 by 8.87 m. Alpha says how much paint is left on the bricks."""
    wide, high = 1024, 1776
    art = np.asarray(Image.open(HERE / "../concepts/places/market-street/baths-sign.webp").convert("RGB").resize((wide, high), Image.LANCZOS)).astype(float) / 255
    fill = lambda n: np.tile(n, (2, 1))[:high]
    y, x = np.mgrid[0:high, 0:wide]
    linear = art**2.2
    # White lead holds on to brick for a century. The colors were thinner and chalk away first.
    lead = step(0.30, 0.62, linear[..., 0]) * step(0.18, 0.40, linear[..., 2])
    holds = 0.86 + 0.12 * lead
    # Rain from the coping has washed it in runs, most of all at the top, and the foot of it stays damp for longest.
    runs = fill(cv2.resize(cloud(51, 6, 200, 1.1)[:64], (SIZE, SIZE), interpolation=cv2.INTER_CUBIC))
    worn = step(0.55, 0.86, runs) * (0.25 + 0.55 * step(0.45, 0, y / high) + 0.35 * step(0.80, 1, y / high))
    worn = np.maximum(worn, 0.62 * step(0.58, 0.88, fill(cloud(52, 2, 40, 1.5))))
    flakes = step(0.60, 0.70, fill(cloud(53, 5, 300, 1.05)) + 0.13 * (worn - 0.3))
    alpha = holds * (1 - worn * (1 - 0.45 * lead)) * (1 - (0.85 - 0.5 * lead) * flakes)
    # It ends raggedly, and is gone before the picture ends.
    rim = np.minimum(np.minimum(x, wide - 1 - x), np.minimum(y, high - 1 - y)) + 26 * (fill(cloud(54, 8, 200, 1.2)) - 0.5)
    alpha *= step(6, 20, rim) * (np.minimum(np.minimum(x, wide - 1 - x), np.minimum(y, high - 1 - y)) > 2)
    # Sun and soot take the strength out of the colors.
    gray = linear.mean(axis=2, keepdims=True)
    linear = (0.92 * linear + 0.08 * gray) * np.array([0.80, 0.78, 0.72])
    return f"market-street-sign: {save('market-street-sign', 255 * np.dstack([linear ** (1 / 2.2), alpha]), 50)} kB, made here"


MADE = {"crackle": crackle, "craze": craze, "canvas": canvas}


def pack_made(name, make):
    color, height, rough = make()
    even = color / color.mean() * 0.25
    lean = [np.roll(height, 1, a) - np.roll(height, -1, a) for a in (1, 0)]
    long = np.sqrt((8 * lean[0]) ** 2 + (8 * lean[1]) ** 2 + 1)
    kb = save(name, 255 * np.clip(even, 0, 1) ** (1 / 2.2), 58)
    kb += save(f"{name}-relief", 255 * np.dstack([0.5 + 4 * lean[0] / long, 0.5 - 4 * lean[1] / long, np.clip(rough, 0, 1)]), 60)
    return f"{name}: {kb} kB, made here"


def pack(name):
    if name == "pores":
        return pack_pores()
    if name == "dial":
        return pack_dial()
    if name == "market-street-sign":
        return pack_sign()
    if name in MADE:
        return pack_made(name, MADE[name])
    return pack_material(name, MATERIALS[name]) if name in MATERIALS else pack_sky(name, SKIES[name])


if __name__ == "__main__":
    wanted = sys.argv[1:] or [*MATERIALS, *MADE, "pores", "dial", "market-street-sign", *SKIES]
    with ThreadPoolExecutor(6) as pool:
        for line in pool.map(pack, wanted):
            print(line, flush=True)
