# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2", "pillow", "scipy", "openexr"]
# ///
"""Builds a core scene and renders it with Cycles.

    uv run models/core/render.py solar            # the finished picture
    uv run models/core/render.py solar --clay     # the gray blockout
    uv run models/core/render.py solar --width 640 --samples 32 --out /tmp/solar.webp
"""

import argparse
import importlib
import os
import sys
import time
from pathlib import Path

import bpy

HERE = Path(__file__).parent
sys.path[:0] = [str(HERE), str(HERE.parent)]

import look  # noqa: E402

SCENES = ("solar", "between", "steam", "swing")
KEEP = HERE.parent.parent / "concepts" / "core" / "built"

args = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
args.add_argument("scene")
args.add_argument("--clay", action="store_true")
args.add_argument("--width", type=int, default=1920)
args.add_argument("--samples", type=int)
args.add_argument("--out", type=Path)
args.add_argument("--save", type=Path, help="also save the scene as a .blend file")
args.add_argument("--region", type=float, nargs=4, metavar=("X0", "Y0", "X1", "Y1"), help="render a part of the picture, from the top left, 0 to 1")
args = args.parse_args()
if args.scene not in SCENES and not (HERE / f"{args.scene}.py").exists():
    sys.exit(f"Pick one of {', '.join(SCENES)}")

look.clay = args.clay
start = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA", "HIP", "METAL"):
    try:
        prefs.compute_device_type = kind
    except TypeError:
        continue
    prefs.get_devices()
    scene.cycles.device = "GPU"
    break

module = importlib.import_module(args.scene)
module.build()
print(f"built in {time.time() - start:.0f} s, {len(bpy.data.objects)} objects", flush=True)

c = scene.cycles
c.samples = args.samples or (128 if args.clay else 512)
c.use_adaptive_sampling, c.adaptive_threshold = True, 0.02
c.use_denoising, c.denoiser = True, "OPENIMAGEDENOISE"
c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
c.max_bounces, c.diffuse_bounces, c.glossy_bounces, c.transmission_bounces, c.transparent_max_bounces, c.volume_bounces = 8, 3, 3, 6, 24, 1
c.sample_clamp_indirect, c.sample_clamp_direct = 6.0, 0
c.caustics_reflective = c.caustics_refractive = False
c.blur_glossy = 0.5
c.volume_step_rate = 2
r = scene.render
r.resolution_x, r.resolution_y, r.resolution_percentage = args.width, round(args.width * 9 / 16), 100
r.use_persistent_data = False
if args.region:
    x0, y0, x1, y1 = args.region
    r.use_border = r.use_crop_to_border = True
    r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
layer = scene.view_layers[0]
layer.use_pass_z = True
scene.view_settings.view_transform = "Raw"
raw = Path(os.environ.get("TMPDIR", "/tmp")) / f"blend-{args.scene}-{os.getpid()}.exr"
r.image_settings.media_type = "MULTI_LAYER_IMAGE"
r.image_settings.file_format = "OPEN_EXR_MULTILAYER"
r.image_settings.color_depth = "16"
r.filepath = str(raw)
if args.save:
    bpy.ops.wm.save_as_mainfile(filepath=str(args.save))
bpy.ops.render.render(write_still=True)

import finish  # noqa: E402

out = args.out or KEEP / f"{args.scene}{'-clay' if args.clay else ''}.webp"
out.parent.mkdir(parents=True, exist_ok=True)
finish.finish(raw, out, None if args.clay else getattr(module, "GRADE", {}))
raw.unlink()
print(f"{out} in {time.time() - start:.0f} s", flush=True)
sys.stdout.flush()
os._exit(0)  # bpy can crash while unloading
