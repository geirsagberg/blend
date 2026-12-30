# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2"]
# ///
"""Builds every model in this folder. Run with `bun run models`."""

import os
import sys
from functools import partial
from importlib import import_module
from pathlib import Path

import bpy

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))

import arches  # noqa: E402
import city  # noqa: E402
import floats  # noqa: E402
import hills  # noqa: E402
import doors  # noqa: E402
import houses  # noqa: E402
import pim  # noqa: E402
import railway  # noqa: E402
import sail  # noqa: E402
import train  # noqa: E402
import yards  # noqa: E402

MODELS = {
    "pim-right-with-pom": pim.build_right,
    "pim-left": pim.build_left,
    "pim-body": pim.build_body,
    "solar-fan": sail.solar_fan,
    "tree": city.tree,
    "far-tree": city.far_tree,
    "bush": city.bush,
    "street-bay": city.street_bay,
    "balcony-bay": city.balcony_bay,
    "shop-bay": city.shop_bay,
    "door-bay": city.door_bay,
    "hall-bay": city.hall_bay,
    "arch-bay": city.arch_bay,
    "home-bay": city.home_bay,
    "roof-top": city.roof_top,
    "roof-saw": city.sawtooth_roof,
    "roof-gable": city.gable_roof,
    "roof-works": city.works_roof,
    "loft-bay": city.loft_bay,
    "tall-bay": city.tall_bay,
    "oriel-bay": city.oriel_bay,
    "main-run": city.main_run,
    "main-end": city.main_end,
    "street-lamp": city.street_lamp,
    "beam-bay": city.beam_bay,
    "truss-main": city.truss_main,
    "truss-main-mended": lambda: city.truss_main(True),
    "truss-main-end": city.truss_main_end,
    "main-drop": city.main_drop,
    "main-frame": city.main_frame,
    "viaduct-arch": city.viaduct_arch,
    "girder-bay": city.girder_bay,
    "vault-bay": city.vault_bay,
    "tray-bay": city.tray_bay,
    "hung-main": city.hung_main,
    "jib-crane": city.jib_crane,
    "pier-walk": city.pier_walk,
    "service-bay": city.service_bay,
    "roof-light": city.roof_light,
    "bench": city.bench,
    "line-pylon": city.line_pylon,
    "line-wheel": city.line_wheel,
    "fruit-carrier": city.fruit_carrier,
    "fruit-crates": city.fruit_crates,
    "stall-red": lambda: city.market_stall(1, "awning"),
    "stall-gold": lambda: city.market_stall(2, "awning_gold"),
    "stall-purple": lambda: city.market_stall(3, "purple"),
    "bird": city.bird,
    "bird-body": partial(city.bird_piece, "bird_body", city.gull_body),
    "bird-wing": partial(city.bird_piece, "bird_wing", city.gull_wing),
    "bird-tip": partial(city.bird_piece, "bird_tip", city.gull_tip),
    "grapple": city.grapple,
    **arches.MODELS,
    **floats.MODELS,
    **hills.MODELS,
    **houses.MODELS,
    **doors.MODELS,
    **railway.MODELS,
    **train.MODELS,
    **yards.MODELS,
}

# Each place has its models in a file of its own, listed there in `MODELS`.
for file in sorted((HERE / "places").glob("*.py")):
    MODELS |= import_module(f"places.{file.stem}").MODELS

wanted = sys.argv[1:] or MODELS
for name in wanted:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MODELS[name]()
    bpy.ops.export_scene.gltf(filepath=str(HERE / f"{name}.glb"), export_format="GLB", export_yup=True, export_morph_normal=False, export_apply=False, export_vertex_color="ACTIVE")
    print(f"{name}: {(HERE / f'{name}.glb').stat().st_size // 1024} kB", flush=True)
sys.stdout.flush()
os._exit(0)  # bpy can crash while unloading
