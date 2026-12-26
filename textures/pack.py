# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11.3", "numpy", "opencv-python-headless"]
# ///
"""Fetches CC0 materials and skies from Poly Haven, makes a few of its own, and packs them for the game. Run with `bun run textures [names]`.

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
from PIL import Image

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
SKIES = {
    "storm": "overcast_soil_puresky",
    "afternoon": "table_mountain_2_puresky",
    "dusk": "belfast_sunset_puresky",
    "lilac": "evening_road_01_puresky",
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
    even = linear / linear.mean(axis=(0, 1)) * 0.25
    kb = save(name, 255 * even ** (1 / 2.2), 62)
    kb += save(f"{name}-relief", np.dstack([normal[..., 0], normal[..., 1], rough[..., 0]]), 66)
    return f"{name}: {kb} kB, one tile is {size:g} m, average color {[round(float(c), 3) for c in linear.mean(axis=(0, 1))]}, roughness {rough.mean() / 255:.2f}"


def ebb(high, wide):
    """The evening of the harbor paintings: rows of small blue-violet clouds with thin orange edges, and a glow along the horizon."""
    # The clouds lie on a ceiling 1 m up. Those overhead are seen large, and those far out as thin bands.
    around, up = np.meshgrid(((np.arange(wide) + 0.5) / wide * 2 - 1) * np.pi, np.radians((90 - 180 * (np.arange(high) + 0.5) / (2 * high - 16)).clip(0)))
    away = 1 / (np.tan(up) ** 0.85 + 0.11)
    x, z = np.sin(around) * away, -np.cos(around) * away
    roll = np.random.default_rng(41)

    def cloud(u, v):
        """Smooth noise from about -2 to 2, one lump for every unit."""
        size, lump = 1024, 16
        grid = cv2.GaussianBlur(np.pad(roll.standard_normal((size, size)), 32, "wrap").astype(np.float32), (0, 0), 6)[32:-32, 32:-32]
        return cv2.remap(grid / grid.std(), (u * lump % size).astype(np.float32), (v * lump % size).astype(np.float32), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)

    # Rows of small lumps run across the view and lean a little.
    turn = 0.16
    x, z = x * np.cos(turn) - z * np.sin(turn) + 40, x * np.sin(turn) + z * np.cos(turn) + 40
    x, z = x + 0.06 * cloud(x * 2.5, z * 2.5), z + 0.04 * cloud(x * 2.3 + 9, z * 2.6 + 3)
    calm = np.degrees(up)
    fine = (calm / 9).clip(0, 1)
    body = 0.4 * cloud(x * 0.9, z * 1.9) + 0.7 * cloud(x * 4, z * 7) + 0.65 * cloud(x * 9, z * 15) * fine**0.4 + 0.45 * cloud(x * 20, z * 32) * fine + 0.3 * cloud(x * 42, z * 64) * fine**2
    off = (np.degrees(around) - 28 + 180) % 360 - 180
    near = np.exp(-((off / 32) ** 2)) * np.exp(-calm / 16)
    low = np.exp(-calm / 5)
    edge = body - 1.45 + 0.4 * near + 0.75 * low
    gap = 1 - np.exp(-(edge.clip(0) / 0.9) ** 1.4)
    # A cloud glows where it thins out, and the sky behind it is pale.
    rim = np.exp(-(((edge - 0.5) / 0.45) ** 2))
    # Right above the sea the bands are too thin to tell apart, and what is left is a glow. The game looks up nothing lower than this.
    haze = np.exp(-(((calm - 1.4).clip(0) / 1.2) ** 2))
    # The sun itself stands before a cloud.
    behind = 1 - 0.85 * np.exp(-((off / 4) ** 2) - ((calm - 9) / 2) ** 2)
    gap, rim = gap * behind * (1 - haze) + (0.2 + 0.4 * near) * haze, rim * behind * (1 - haze)
    body = body * (1 - haze)
    body, gap, rim, near, low = (part[..., None] for part in (body, gap, rim, near, low))
    violet = np.array([0.115, 0.126, 0.275]) * np.exp(0.36 * body.clip(-2, 1.6)) * (1 + low * [0.9, 0.5, 0.15]) * (1 + near * [0.45, 0.12, -0.1])
    pale = np.array([0.52, 0.25, 0.17]) * np.exp(0.22 * (body - 1.8)) * (1 + low * [0.7, 0.25, -0.1]) * (1 + near * [1.3, 0.7, 0.1])
    ember = np.array([0.55, 0.18, 0.03]) * (0.6 + 0.8 * low + near * [2.2, 1.7, 0.9])
    halo = np.exp(-((off / 5) ** 2) - ((calm - 9) / 4) ** 2)[..., None]
    return violet * (1 - gap) + pale * gap + ember * rim + halo * [0.35, 0.13, 0.02]


def pack_ebb():
    half = ebb(1032, 4096)
    return f"sky-ebb: {save('sky-ebb', 255 * np.sqrt(np.clip(half / half.mean() / SKY_RANGE, 0, 1)), 70)} kB"
def lilac(light):
    """The evening over the hillside homes: broken lilac cloud, lit peach from below by a sun that is about to touch the sea."""
    high, wide = light.shape[:2]
    rows = high // 2 + 8
    level = np.log(light[:rows].mean(axis=2).clip(1e-3)).astype(np.float32)
    detail = level - cv2.GaussianBlur(level, (0, 0), 70)
    detail /= np.sqrt(cv2.GaussianBlur(detail * detail, (0, 0), 120)) + 0.02
    around, up = np.meshgrid((np.arange(wide) + 0.5) / wide * 360 - 180, (90 - 180 * (np.arange(rows) + 0.5) / high).clip(0, 90))
    look = lambda u, v: cv2.remap(detail, ((u / 360 + 0.5) * wide).astype(np.float32), ((0.5 - v / 180) * high).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    def clouds(around):
        # The best clouds of the picture are turned to face down the estuary, and mirrored behind.
        first = look((np.abs((around / 1.15 + 90) % 360 - 180) - 90) * 0.72 - 32, up * 0.92 + 5)
        # The second layer is mirrored elsewhere, so that no pattern shows.
        second = look((np.abs((around / 1.1 + 20) % 360 - 180) - 90) * 1.15 + 60, (90 - np.abs(90 - up * 1.5)) * 0.7 + 12)
        return 0.62 * (first + second)

    # Behind, where the picture closes, its two ends run into each other.
    close = ((np.abs(around) - 140) / 40).clip(0, 1)
    close = (0.5 * close * close * (3 - 2 * close))
    cloud = (clouds(around) * (1 - close) + clouds(around - 360 * np.sign(around)) * close)[..., None]
    off = (around + 12 + 180) % 360 - 180
    glow = lambda across, middle, tall: np.exp(-((off / across) ** 2) - ((up - middle) / tall) ** 2)[..., None]
    lit = 1 / (1 + np.exp(-(cloud - 1.2 + 0.9 * glow(60, 4, 22)) * 3))
    low = np.exp(-up / 7)[..., None]
    shade = np.array([0.148, 0.120, 0.248]) * np.exp(0.30 * cloud.clip(-2, 1.6)) * (1 + low * [0.5, 0.25, 0.15])
    peach = np.array([0.66, 0.245, 0.17]) * (1 + glow(38, 6, 16) * [1.1, 0.75, 0.15])
    gold = np.array([1.15, 0.36, 0.12]) * glow(40, 2.4, 1.7) + np.array([1.9, 0.62, 0.10]) * glow(8, 3.4, 1.7)
    return shade * (1 - lit) + peach * lit + gold


# A sky with colors of its own, made from the clouds of the one it comes from.
RECOLORED = {"lilac": lilac}


def pack_sky(name, source):
    files = json.loads(get(f"https://api.polyhaven.com/files/{source}"))
    light = picture(get(files["hdri"]["4k"]["hdr"]["url"]), cv2.IMREAD_UNCHANGED).astype(float)
    high, wide = light.shape[:2]
    level = light.mean(axis=2)
    y, x = np.unravel_index(cv2.GaussianBlur(level, (0, 0), 6).argmax(), level.shape)
    half = RECOLORED[name](light) if name in RECOLORED else light[: high // 2 + 8]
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


def crackle():
    """Old glaze: a net of fine brown cracks, finer cracks within it, and dirt that has settled along them."""
    wide, thin = cells(4, 70), cells(9, 420)
    crack = np.maximum(step(0.0045, 0.001, wide), 0.55 * step(0.0028, 0.0008, thin) * step(0.4, 0.6, cloud(3, 1, 6)))
    dirt = step(0.05, 0, wide) * cloud(5, 2, 40) * 0.5 + step(0.5, 0.85, cloud(6, 1, 30)) * 0.5
    tone = (0.86 + 0.28 * cloud(7, 1, 60)) * (1 - 0.45 * dirt)
    color = tone[..., None] * (1 - crack[..., None] * np.array([0.62, 0.76, 0.9])) * (1 - dirt[..., None] * np.array([0, 0.06, 0.16]))
    return color, -1.6 * crack + 1.2 * cloud(8, 1, 8), 0.5 + 0.3 * dirt + 0.3 * crack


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


MADE = {"crackle": crackle, "canvas": canvas}


def spray(high=1032, wide=4096):
    """The sky of the weir paintings: rows of small clouds that run out from a low sun, cream and orange on deep blue. The sun is in the middle."""
    up = np.radians(90 - 90 * (np.arange(high) + 0.5) / (high - 8)).clip(0.004)[:, None]
    around = (2 * np.pi * ((np.arange(wide) + 0.5) / wide - 0.5))[None, :]
    near = np.cos(up) * np.cos(around) * np.cos(np.radians(12)) + np.sin(up) * np.sin(np.radians(12))
    # The clouds lie on a flat ceiling, stretched along the wind, so that they run together towards the horizon.
    out = 1 / np.tan(up + 0.05)
    along, across = out * np.cos(around - 0.35), out * np.sin(around - 0.35)
    layer = lambda picture, a, b, on: cv2.remap(picture.astype(np.float32), *[((v * SIZE) % SIZE).astype(np.float32) for v in ((along + on) * a + 0.3, across * b + 0.6)], cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    pictures = cloud(31, 2, 10, 1.2), cloud(32, 4, 60, 1.7), cloud(33, 10, 120, 1.5)
    far = np.exp(-6 * up)
    body = lambda on: 0.38 * layer(pictures[0], 0.07, 0.17, on) + (0.42 * layer(pictures[1], 0.12, 0.36, on) + 0.2 * layer(pictures[2], 0.2, 0.6, on)) * (1 - far * 0.7) + 0.31 * far * 0.95
    here = body(0) - 0.035 * np.exp((near - 1) * 12)  # they thin out around the sun
    cover = step(0.5, 0.63, here) * (1 - 0.45 * far)
    # The side that faces the sun is lit.
    thick = np.clip(step(0.56, 0.76, here) * 0.75 + (body(0.13) - here) * 6, 0, 1)
    height = np.sin(up)
    rgb = lambda *c: np.array(c)[None, None, :]
    fade = lambda v: np.broadcast_to(v, (high, wide))[..., None]
    glow, mid_glow, wide_glow = [fade(np.exp((near - 1) * k)) for k in (300, 22, 7)]
    blue = rgb(0.05, 0.17, 0.62) + (rgb(0.12, 0.29, 0.8) - rgb(0.05, 0.17, 0.62)) * fade(np.exp(-height * 3.2))
    low = fade(np.exp(-height * 15))
    air = blue + (rgb(1.05, 0.66, 0.46) - blue) * low * (0.3 + 0.3 * wide_glow) + (rgb(0.8, 0.42, 0.3) - blue) * mid_glow * 0.2 + (rgb(2.2, 0.95, 0.15) - blue) * glow * 0.7
    lit = rgb(1.25, 0.86, 0.56) * (1 - mid_glow) + rgb(1.35, 0.56, 0.09) * mid_glow
    shade = rgb(0.50, 0.46, 0.66) * (1 - 0.5 * mid_glow) + rgb(0.4, 0.16, 0.04) * mid_glow
    clouds = lit + (shade - lit) * fade(thick) * 0.8
    return air + (clouds - air) * fade(cover * 0.92)


def harvest(high=1032, wide=4096):
    """The sky of the orchard paintings: deep blue, with small white clouds that the wind has combed into slanting streaks."""
    up = np.radians(90 - 90 * (np.arange(high) + 0.5) / (high - 8)).clip(0.004)[:, None]
    around = (2 * np.pi * ((np.arange(wide) + 0.5) / wide - 0.5))[None, :]
    height = np.sin(up)
    # The clouds lie on a flat ceiling, and the wind blows along it from the left of the estuary.
    out = np.cos(up) / (height + 0.16)
    along, across = out * np.cos(around + 1.2), out * np.sin(around + 1.2)
    layer = lambda picture, a, b: cv2.remap(picture.astype(np.float32), *[((v * SIZE) % SIZE).astype(np.float32) for v in (along * a + 0.3, across * b + 0.6)], cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    bend = 0.05 * (layer(cloud(41, 1, 5), 0.2, 0.3) - 0.5)
    along, across = along + bend, across + 2 * bend
    banks = layer(cloud(42, 3, 14, 1.2), 0.16, 0.22)
    streaks = 0.42 * layer(cloud(43, 8, 60, 1.3), 0.2, 0.7) + 0.38 * layer(cloud(44, 8, 160, 1.1), 0.24, 1.3) + 0.2 * layer(cloud(45, 12, 300, 1), 0.8, 2)
    cover = step(0.52, 0.78, streaks + 1.1 * (banks - 0.54)) * step(0.015, 0.14, height)
    rgb = lambda *c: np.array(c)[None, None, :]
    fade = lambda v: np.broadcast_to(v, (high, wide))[..., None]
    air = rgb(0.035, 0.15, 0.62) + (rgb(0.13, 0.36, 0.95) - rgb(0.035, 0.15, 0.62)) * fade(np.exp(-height * 3.2))
    air = air + (rgb(0.62, 0.78, 1.0) - air) * fade(np.exp(-height * 14)) * 0.8
    lit = rgb(1.5, 1.36, 1.2) + (rgb(0.72, 0.8, 1.05) - rgb(1.5, 1.36, 1.2)) * fade(step(0.62, 0.8, streaks)) * 0.35
    return air + (lit - air) * fade(cover * 0.85)


def pack_painted(name):
    half = PAINTED[name]()
    return f"sky-{name}: {save(f'sky-{name}', 255 * np.sqrt(np.clip(half / half.mean() / SKY_RANGE, 0, 1)), 55)} kB, made here"


PAINTED = {"spray": spray, "harvest": harvest}


def pack_made(name, make):
    color, height, rough = make()
    even = color / color.mean() * 0.25
    lean = [np.roll(height, 1, a) - np.roll(height, -1, a) for a in (1, 0)]
    long = np.sqrt((8 * lean[0]) ** 2 + (8 * lean[1]) ** 2 + 1)
    kb = save(name, 255 * np.clip(even, 0, 1) ** (1 / 2.2), 58)
    kb += save(f"{name}-relief", 255 * np.dstack([0.5 + 4 * lean[0] / long, 0.5 - 4 * lean[1] / long, np.clip(rough, 0, 1)]), 60)
    return f"{name}: {kb} kB, made here"


def pack(name):
    if name.removeprefix("sky-") in PAINTED:
        return pack_painted(name.removeprefix("sky-"))
    if name in MADE:
        return pack_made(name, MADE[name])
    if name == "ebb":
        return pack_ebb()
    return pack_material(name, MATERIALS[name]) if name in MATERIALS else pack_sky(name, SKIES[name])


if __name__ == "__main__":
    wanted = sys.argv[1:] or [*MATERIALS, *MADE, *SKIES, "ebb", *PAINTED]
    with ThreadPoolExecutor(6) as pool:
        for line in pool.map(pack, wanted):
            print(line, flush=True)
