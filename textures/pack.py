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


def lilac(light):
    """The evening over the hillside homes: broken lilac cloud, lit peach from below by a sun that is about to touch the sea."""
    high, wide = light.shape[:2]
    rows = high // 2 + 8
    level = np.log(light[:rows].mean(axis=2).clip(1e-3)).astype(np.float32)
    detail = level - cv2.GaussianBlur(level, (0, 0), 70)
    detail /= np.sqrt(cv2.GaussianBlur(detail * detail, (0, 0), 120)) + 0.02
    around, up = np.meshgrid((np.arange(wide) + 0.5) / wide * 360 - 180, (90 - 180 * (np.arange(rows) + 0.5) / high).clip(0, 90))
    # The best clouds of the picture are turned to face down the estuary, and mirrored behind.
    fold = np.abs((around / 1.15 + 90) % 360 - 180) - 90
    look = lambda p, u, v: cv2.remap(p, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    cloud = look(detail, ((fold * 0.72 - 32) / 360 + 0.5) * wide, (0.5 - (up * 0.92 + 5) / 180) * high)[..., None]
    # The second layer is mirrored elsewhere, so that no pattern shows.
    fold = np.abs((around / 1.1 + 20) % 360 - 180) - 90
    cloud = 0.62 * cloud + 0.62 * look(detail, ((fold * 1.15 + 60) / 360 + 0.5) * wide, (0.5 - (up * 1.5 % 90 * 0.7 + 12) / 180) * high)[..., None]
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


if __name__ == "__main__":
    wanted = sys.argv[1:] or [*MATERIALS, *SKIES]
    with ThreadPoolExecutor(6) as pool:
        for line in pool.map(lambda n: pack_material(n, MATERIALS[n]) if n in MATERIALS else pack_sky(n, SKIES[n]), wanted):
            print(line, flush=True)
