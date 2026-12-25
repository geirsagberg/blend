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
    "pim-leg": pim.build_leg,
    "pim-torso": pim.build_torso,
    "solar-fan": city.solar_fan,
    "pier": city.pier,
    "tower-funnel": city.tower_funnel,
    "tower-discs": city.tower_discs,
    "tower-loop": city.tower_loop,
    "spire-below": city.spire_below,
    "garden-tree": city.garden_tree,
    "beam-bay": city.beam_bay,
    "rail-bay": city.rail_bay,
    "turbine": city.turbine,
    "turbine-rotor": city.turbine_rotor,
    "bath": city.bath,
    "washing": city.washing,
    "goal": city.goal,
    "players": city.players,
    "train-car": lambda: city.train_car(False),
    "train-nose": lambda: city.train_car(True),
    "steam-mains": city.pipes,
    "stall-red": lambda: city.market_stall(1, "awning"),
    "stall-gold": lambda: city.market_stall(2, "awning_gold"),
    "stall-purple": lambda: city.market_stall(3, "purple"),
    "people-a": lambda: city.people_group("people_a", 20, 3),
    "people-b": lambda: city.people_group("people_b", 40, 4),
    "people-c": lambda: city.people_group("people_c", 65, 3),
    "people-d": lambda: city.people_group("people_d", 81, 4),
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
