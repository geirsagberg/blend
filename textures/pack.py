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
    "ebb": "citrus_orchard_puresky",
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


def ebb(light):
    """The evening of the harbor paintings: one deck of broken violet cloud that runs out to the horizon, with peach light in the gaps."""
    high, wide = light.shape[:2]
    # Lay the clouds from overhead out flat, as if on a ceiling 1 m up, 5 m wide.
    size, half = 2048, 2.5
    flat = ((np.arange(size) + 0.5) / size * 2 - 1) * half
    x, z = np.meshgrid(flat, flat)
    around, up = np.arctan2(x, -z), np.arctan2(1, np.hypot(x, z))
    level = np.log(light.mean(axis=2).clip(1e-3)).astype(np.float32)
    look = lambda picture, u, v: cv2.remap(picture, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
    deck = look(level, (around / 2 / np.pi + 0.5) * wide, (0.5 - up / np.pi) * high)
    deck = deck - cv2.GaussianBlur(deck, (0, 0), 110)
    deck /= deck.std()
    # See that ceiling in perspective. Its clouds are longer across than they are deep.
    around, up = np.meshgrid(((np.arange(wide) + 0.5) / wide * 2 - 1) * np.pi, np.radians((90 - 180 * (np.arange(high // 2 + 8) + 0.5) / high).clip(0)))
    away = 1.35 / (np.tan(up) ** 0.8 + 0.055)
    x, z = np.sin(around) * away, -np.cos(around) * away
    turn = 0.3
    x, z = (x * np.cos(turn) - z * np.sin(turn)) * 1.0 + 0.9, (x * np.sin(turn) + z * np.cos(turn)) * 1.9 + 0.4
    # Clouds that lean on each other hide where the picture of them is mirrored.
    x, z = x + 0.8 * np.sin(z * 0.9 + 0.5), z + 0.6 * np.sin(x * 0.7 + 2)
    fold = lambda v: np.abs(((v / half + 1) / 2 + 1) % 2 - 1) * (size - 1)
    # Large clouds are broken up by smaller ones, softened far away where they would be too fine to draw.
    soft = cv2.GaussianBlur(deck, (0, 0), 9)
    far = (1 - np.degrees(up) / 14).clip(0, 1)
    seen = lambda u, v, blur: look(deck.astype(np.float32), fold(u), fold(v)) * (1 - blur) + look(soft.astype(np.float32), fold(u), fold(v)) * blur
    local = (0.6 * seen(x, z, far) + 0.85 * seen(1.5 * x + 1.1, 2.9 * z - 0.6, far ** 0.5))[..., None]
    # The furthest clouds run together.
    local = local * ((np.degrees(up) - 1) / 6).clip(0, 1)[..., None] ** 0.7
    # The gaps are widest around the sun, and along the horizon.
    off = (np.degrees(around) - 28 + 180) % 360 - 180
    up = np.degrees(up)
    near = (np.exp(-((off / 42) ** 2)) * np.exp(-up / 20))[..., None]
    low = np.exp(-up / 5)[..., None]
    gap = 1 / (1 + np.exp(-(local - 1.75 + 0.8 * near + 0.7 * low) * 2.6))
    violet = np.array([0.115, 0.152, 0.325]) * np.exp(0.4 * local.clip(-2.5, 1.2)) * (1 + low * [0.7, 0.45, 0.3]) * (1 + near * [0.3, 0.0, -0.15])
    peach = np.array([1.15, 0.44, 0.2]) * (0.6 + near * [1.5, 1.05, 0.5]) * (0.55 + 0.35 * local.clip(0, 3))
    halo = np.exp(-((off / 9) ** 2) - ((up - 11) / 7) ** 2)[..., None]
    return violet * (1 - gap) + peach * gap + halo * [0.45, 0.16, 0.03]


def pack_sky(name, source):
    files = json.loads(get(f"https://api.polyhaven.com/files/{source}"))
    light = picture(get(files["hdri"]["4k"]["hdr"]["url"]), cv2.IMREAD_UNCHANGED).astype(float)
    high, wide = light.shape[:2]
    level = light.mean(axis=2)
    y, x = np.unravel_index(cv2.GaussianBlur(level, (0, 0), 6).argmax(), level.shape)
    half = ebb(light) if name == "ebb" else light[: high // 2 + 8]
    average = float(half.mean())
    kb = save(f"sky-{name}", 255 * np.sqrt(np.clip(half / average / SKY_RANGE, 0, 1)), 70)
    return f"sky-{name}: {kb} kB, brightest at {(x + 0.5) / wide:.3f} around and {90 - 180 * (y + 0.5) / high:.0f} degrees up"


if __name__ == "__main__":
    wanted = sys.argv[1:] or [*MATERIALS, *SKIES]
    with ThreadPoolExecutor(6) as pool:
        for line in pool.map(lambda n: pack_material(n, MATERIALS[n]) if n in MATERIALS else pack_sky(n, SKIES[n]), wanted):
            print(line, flush=True)
