"""Downloads the CC0 textures and skies the materials use. Nothing here is stored in Git.

Everything comes from Poly Haven (https://polyhaven.com/a/<name>) under CC0 1.0, see https://polyhaven.com/license.
"""

import json
import os
import urllib.request
from pathlib import Path

CACHE = Path(os.environ.get("BLEND_TEXTURES", Path.home() / ".cache" / "blend-textures"))

# name: what it is used for
TEXTURES = {
    "dirty_concrete": "cast concrete",
    "concrete_wall_006": "rough concrete on piers",
    "large_grey_tiles": "terrace paving",
    "concrete_pavement": "terrace edges",
    "red_brick_03": "brick",
    "church_bricks_02": "distant and vault brick",
    "square_brick_paving": "street setts",
    "rusty_metal_04": "flaking paint on steel",
    "rust_coarse_01": "rust",
    "green_metal_rust": "scratches in painted steel",
    "corrugated_iron_02": "stall roofs",
    "brown_leather": "Pim's glove",
    "denim_fabric_03": "Pim's sleeve and awnings",
    "weathered_planks": "timber",
    "bark_brown_02": "tree trunks",
}
SKIES = {
    "overcast_soil_puresky": "the storm in Swing and the night in Steam",
    "evening_road_01_puresky": "the late afternoon in Solar",
    "belfast_sunset_puresky": "the dusk in Between",
}
# Older assets name their color map differently.
MAPS = {"color": ("Diffuse", "diff_png", "diffuse", "col_1", "coll1", "col_01"), "normal": ("nor_gl",), "rough": ("Rough",)}


def _fetch(url, to):
    if not to.exists():
        to.parent.mkdir(parents=True, exist_ok=True)
        print("fetching", url, flush=True)
        part = to.with_suffix(".part")
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "texture-fetch/1.0"})) as r:
            part.write_bytes(r.read())
        part.rename(to)
    return to


def _files(name):
    return json.loads(_fetch(f"https://api.polyhaven.com/files/{name}", CACHE / name / "files.json").read_text())


def texture(name, kind="color", size="2k"):
    assert name in TEXTURES, f"list {name} in TEXTURES"
    to = CACHE / name / f"{kind}_{size}.jpg"
    if not to.exists():
        maps = _files(name)
        _fetch(maps[next(k for k in MAPS[kind] if k in maps)][size]["jpg"]["url"], to)
    return to


def sky(name, size="4k"):
    assert name in SKIES, f"list {name} in SKIES"
    to = CACHE / name / f"{size}.hdr"
    return to if to.exists() else _fetch(_files(name)["hdri"][size]["hdr"]["url"], to)


if __name__ == "__main__":
    for name in TEXTURES:
        for kind in MAPS:
            texture(name, kind)
    for name in SKIES:
        sky(name, "8k")
