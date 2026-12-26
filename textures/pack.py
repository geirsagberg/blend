# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow>=11.3", "numpy", "opencv-python-headless"]
# ///
"""Fetches CC0 materials and skies from Poly Haven and packs them for the game. Run with `bun run textures [names]`.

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
}
# What peels off these has another color than what stays, which would look wrong under any other tint.
GRAY = {"peeling"}
SKIES = {
    "storm": "overcast_soil_puresky",
    "afternoon": "table_mountain_2_puresky",
    "dusk": "belfast_sunset_puresky",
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
    """The evening of the harbor paintings: a few broad, calm bands of violet cloud, with light between them that burns orange near the horizon."""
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

    # Bands run across the view and lean a little.
    turn = 0.16
    x, z = x * np.cos(turn) - z * np.sin(turn) + 40, x * np.sin(turn) + z * np.cos(turn) + 40
    x, z = x + 0.12 * cloud(x * 1.5, z * 1.5), z + 0.07 * cloud(x * 1.3 + 9, z * 1.6 + 3)
    calm = np.degrees(up)
    fine = (calm / 9).clip(0, 1)
    body = cloud(x * 0.7, z * 2.3) + 0.75 * cloud(x * 1.9, z * 5.4) * fine**0.4 + 0.5 * cloud(x * 5, z * 11) * fine + 0.3 * cloud(x * 13, z * 24) * fine**2
    off = (np.degrees(around) - 28 + 180) % 360 - 180
    near = np.exp(-((off / 38) ** 2)) * np.exp(-calm / 22)
    low = np.exp(-calm / 6.5)
    edge = body - 1.5 + 0.45 * near + 0.5 * low + 0.62 * (calm / 26).clip(0, 1)
    gap = (edge / 0.9).clip(0, 1) * (0.5 + 0.5 * np.exp(-calm / 40))
    # Right above the sea the bands are too thin to tell apart, and what is left is a glow.
    haze = np.exp(-((calm / 2.6) ** 2))
    # The sun itself stands before a cloud.
    gap *= 1 - 0.85 * np.exp(-((off / 5.5) ** 2) - ((calm - 9.5) / 2.6) ** 2)
    gap = gap * (1 - haze) + (0.25 + 0.55 * near) * haze
    body, gap, near, low = (part[..., None] for part in (body, gap, near, low))
    violet = np.array([0.100, 0.122, 0.290]) * np.exp(0.26 * body.clip(-2, 1.6)) * (1 + low * [1.3, 0.55, 0.05]) * (1 + near * [0.55, 0.12, -0.2]) * (1 + (calm / 40).clip(0, 1)[..., None] * [0.1, 0.3, 0.3])
    light = np.array([1.05, 0.42, 0.19]) * (0.62 + near * [1.5, 0.8, 0.2]) * (1 + low * [0.5, 0.05, -0.25])
    halo = np.exp(-((off / 7) ** 2) - ((calm - 9) / 5) ** 2)[..., None]
    return violet * (1 - gap) + light * gap + halo * [0.5, 0.14, 0.015]


def pack_ebb():
    half = ebb(1032, 4096)
    return f"sky-ebb: {save('sky-ebb', 255 * np.sqrt(np.clip(half / half.mean() / SKY_RANGE, 0, 1)), 70)} kB"


def pack_sky(name, source):
    files = json.loads(get(f"https://api.polyhaven.com/files/{source}"))
    light = picture(get(files["hdri"]["4k"]["hdr"]["url"]), cv2.IMREAD_UNCHANGED).astype(float)
    high, wide = light.shape[:2]
    level = light.mean(axis=2)
    y, x = np.unravel_index(cv2.GaussianBlur(level, (0, 0), 6).argmax(), level.shape)
    half = light[: high // 2 + 8]
    average = float(half.mean())
    kb = save(f"sky-{name}", 255 * np.sqrt(np.clip(half / average / SKY_RANGE, 0, 1)), 70)
    return f"sky-{name}: {kb} kB, brightest at {(x + 0.5) / wide:.3f} around and {90 - 180 * (y + 0.5) / high:.0f} degrees up"


if __name__ == "__main__":
    wanted = sys.argv[1:] or [*MATERIALS, *SKIES, "ebb"]
    with ThreadPoolExecutor(6) as pool:
        for line in pool.map(lambda n: pack_material(n, MATERIALS[n]) if n in MATERIALS else pack_ebb() if n == "ebb" else pack_sky(n, SKIES[n]), wanted):
            print(line, flush=True)
