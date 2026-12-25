# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2"]
# ///
"""Builds every model in this folder. Run with `bun run models`."""

import os
import sys
from pathlib import Path

import bpy

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

import city  # noqa: E402
import pim  # noqa: E402

MODELS = {
    "pim-right-with-pom": pim.build_right,
    "pim-left": pim.build_left,
    "house-a": lambda: city.house(1, 9, 7, 2),
    "house-b": lambda: city.house(2, 12, 7.5, 3),
    "house-c": lambda: city.house(3, 7, 7, 4),
    "house-d": lambda: city.house(4, 14, 8, 2),
    "house-e": lambda: city.house(5, 10, 8, 5),
    "solar-fan": city.solar_fan,
    "canopy-truss": city.canopy_truss,
    "viaduct": city.viaduct,
    "pier": city.pier,
    "train-car": lambda: city.train_car(False),
    "train-nose": lambda: city.train_car(True),
    "steam-mains": city.pipes,
    "tree-pine": lambda: city.tree("pine", 3),
    "tree-blossom": lambda: city.tree("blossom", 8),
    "tree-cypress": lambda: city.tree("cypress", 5),
    "stall-red": lambda: city.market_stall(1, "awning"),
    "stall-gold": lambda: city.market_stall(2, "awning_gold"),
    "stall-purple": lambda: city.market_stall(3, "purple"),
    "people-a": lambda: city.people_group("people_a", 20, 3),
    "people-b": lambda: city.people_group("people_b", 40, 4),
    "people-c": lambda: city.people_group("people_c", 65, 3),
    "people-d": lambda: city.people_group("people_d", 81, 4),
    "football-pitch": city.football_pitch,
    "sky-pool": city.sky_pool,
    "rooftop": city.rooftop,
    "sea-farm": city.sea_farm,
    "bird": city.bird,
    "grapple": city.grapple,
}

wanted = sys.argv[1:] or MODELS
for name in wanted:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MODELS[name]()
    bpy.ops.export_scene.gltf(filepath=str(HERE / f"{name}.glb"), export_format="GLB", export_yup=True, export_morph_normal=False, export_apply=False)
    print(f"{name}: {(HERE / f'{name}.glb').stat().st_size // 1024} kB", flush=True)
sys.stdout.flush()
os._exit(0)  # bpy can crash while unloading
