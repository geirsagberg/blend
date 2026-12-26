# /// script
# requires-python = "==3.11.*"
# dependencies = ["bpy==5.0.1", "numpy<2", "pillow"]
# ///
"""Packs a person made in Tripo for the game: `uv run models/person.py <tripo.glb> <name> <height in meters>`.

Writes `person-<name>.glb`, which holds the same person at three levels of detail on one rig, and the textures.
Clips in the file go to `person-moves.glb`. Every rig from Tripo has the same bones, so one person's clips move them all."""

import io
import math
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

HERE = Path(__file__).parent
SOURCE, NAME, HEIGHT = Path(sys.argv[1]), f"person-{sys.argv[2]}", float(sys.argv[3])
TEXTURE = 1024
# How many triangles each level of detail may have.
DETAIL = {"near": 16000, "mid": 3000, "far": 600}


def pixels(image):
    """A picture inside the file, as Pillow sees it."""
    return Image.open(io.BytesIO(image.packed_file.data)).convert("RGB")


def textures(material):
    """The color, the relief with the roughness in blue, and the metal, as the surface kind `baked` reads them."""
    found = {}
    for link in material.node_tree.links:
        if link.from_node.type != "TEX_IMAGE":
            continue
        to = link.to_node.type
        found["color" if link.to_socket.name == "Base Color" else "normal" if to == "NORMAL_MAP" else "rough" if to == "SEPARATE_COLOR" else to] = link.from_node.image
    size = (TEXTURE, TEXTURE)
    color, normal, rough = (pixels(found[key]).resize(size, Image.LANCZOS) for key in ("color", "normal", "rough"))
    # Tripo often makes dark cloth and skin too glossy; lift non-metallic roughness to match Blend's painted materials.
    mr = np.asarray(rough, dtype=np.float32) / 255.0
    r_ch, m_ch = mr[..., 1], mr[..., 2]
    matte = np.clip(0.60 + 0.38 * r_ch, 0.0, 1.0)
    r_out = np.where(m_ch < 0.25, matte, r_ch)
    rough_img = Image.fromarray(np.clip(r_out * 255.0, 0, 255).astype(np.uint8), mode="L")
    relief = Image.merge("RGB", (normal.getchannel(0), normal.getchannel(1), rough_img))
    for suffix, picture in (("", color), ("-relief", relief), ("-metal", rough.getchannel(2).convert("RGB"))):
        file = HERE.parent / "textures" / f"{NAME}{suffix}.avif"
        picture.save(file, quality=70)
        print(f"{file.name} {file.stat().st_size // 1024} kB")


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps = 24
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
body = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.polygons))
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
for other in [o for o in bpy.data.objects if o.type == "MESH" and o is not body]:
    bpy.data.objects.remove(other)

textures(body.data.materials[0])
body.data.materials[0].name = NAME
# The textures have files of their own.
body.data.materials[0].node_tree.nodes.clear()

rig.data.pose_position = "REST"
bpy.context.view_layer.update()
corners = [body.matrix_world @ Vector(c) for c in body.bound_box]
low, high = (Vector(f(c[i] for c in corners) for i in range(3)) for f in (min, max))
size = HEIGHT / (high.z - low.z)
# Tripo faces +X, and the game's people face -Z in glTF.
place = Matrix.Rotation(math.pi / 2, 4, "Z") @ Matrix.Scale(size, 4) @ Matrix.Translation((-(low.x + high.x) / 2, -(low.y + high.y) / 2, -low.z))
top = rig
while top.parent:
    top = top.parent
top.matrix_world = place @ top.matrix_world
print("size", tuple(round(v * size, 2) for v in high - low), "bones", len(rig.data.bones), "clips", [a.name for a in bpy.data.actions])


def export(name, objects, **options):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    file = HERE / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(file), export_format="GLB", use_selection=True, export_yup=True, export_image_format="NONE", export_tangents=False, export_def_bones=False, **options)
    print(f"{file.name} {file.stat().st_size // 1024} kB")


levels = []
for name, most in DETAIL.items():
    level = body.copy()
    level.data = body.data.copy()
    level.name = level.data.name = name
    bpy.context.scene.collection.objects.link(level)
    level.data.calc_loop_triangles()
    count = len(level.data.loop_triangles)
    if count > most:
        thin = level.modifiers.new("thin", "DECIMATE")
        thin.ratio = most / count
        thin.use_collapse_triangulate = True
        # The rig has to stay the last one.
        with bpy.context.temp_override(object=level, active_object=level):
            bpy.ops.object.modifier_move_to_index(modifier="thin", index=0)
            bpy.ops.object.modifier_apply(modifier="thin")
    levels.append(level)
bpy.data.objects.remove(body)
rig.data.pose_position = "POSE"
export(NAME, [rig, *levels], export_animations=False)
if bpy.data.actions:
    # Twelve poses a second are plenty, since the game blends between them.
    export("person-moves", [rig], export_animation_mode="ACTIONS", export_force_sampling=True, export_frame_step=2, export_optimize_animation_size=True)
