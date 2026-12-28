# Sunset landing

A standalone three.js WebGPU scene at 1600 × 900. Run these commands at the repository root on the machine serving the files.

```sh
bun install
bun run spike
```

The first run downloads about 196 MB of textures and sky into the ignored `assets/` folder. Open [the landing](http://127.0.0.1:4278/) with hardware WebGPU. To view a server on the Mini from a MacBook, forward port 4278 over SSH. The browser runs the GPU work on the viewing machine.

Click the scene to fly. Look with the mouse, move with WASD, descend with Q and rise with E. Hold Shift to fly faster. Esc pauses the scene and releases the mouse. Click to resume or reload to return to the start. The camera passes through walls.

Free flight uses the 33 ms preset by default. Choose [16 ms](http://127.0.0.1:4278/?quality=16) for faster rendering.

Fixed views accumulate 96 samples and stop. Choose [landing](http://127.0.0.1:4278/?view=eye), [door](http://127.0.0.1:4278/?view=door), [steps](http://127.0.0.1:4278/?view=steps) or [sun](http://127.0.0.1:4278/?view=sun). Add `quality=33` or `quality=16` to any view for live rendering. The [33 ms move](http://127.0.0.1:4278/?view=move&quality=33) and [16 ms move](http://127.0.0.1:4278/?view=move&quality=16) stop after ten seconds.

## Rendering

The browser builds every mesh, including the city. Height samples displace the concrete. Normal, color and roughness maps carry the fine detail. Wind displaces leaves and laundry. No scene lighting or views are baked.

In the stills, each sample changes the lens position, subpixel offset, sun direction within a small disk and direction of a shadowed sky light. A half-float target accumulates linear light before bloom and ACES tone mapping. Screen-space indirect light and contact occlusion supplement the HDR environment and a warm fill near the door. Shafts use ray marching through the sun shadow map. Leaves and laundry approximate transmission. Off-screen light transport and multiple diffuse bounces are missing.

The live modes use four-sample MSAA, one shadowed sky direction and spatial filtering. The 33 ms mode samples indirect light at 84% of each dimension. The 16 ms mode uses 57%, fewer indirect samples and fewer steps through the air. Both keep the same meshes, textures and shadow maps.

## Reproduce

Install the capture browser with `bunx playwright-core install chromium` if needed. Run from this folder on the Mini with the viewer closed. Choose a folder outside Git for `OUT`.

```sh
export OUT="$(mktemp -d)"
views=eye,door,steps,sun
lockf -k /tmp/blend-capture.lock bun capture.ts unlimited "$views" 96
lockf -k /tmp/blend-capture.lock bun capture.ts cost "$views" 96
lockf -k /tmp/blend-capture.lock bun capture.ts profile eye 1 passes
for q in 33 16; do
  lockf -k /tmp/blend-capture.lock bun capture.ts "$q" "$views" 1 "quality=$q"
  lockf -k /tmp/blend-capture.lock bun capture.ts profile "$views" 1 "quality=$q&passes"
done
for start in 0 60 120 180; do
  lockf -k /tmp/blend-capture.lock bun capture.ts frame "$(seq -s, "$start" "$((start+59))")" 24
done
ffmpeg -framerate 24 -i "$OUT/frame-%d.png" -c:v libx264 -crf 14 -pix_fmt yuv420p "$OUT/landing.mp4"
```

The profiler warms up 40 frames and times 48 between GPU queue fences. Each pass cost estimates time saved over 32 frames with that pass frozen. The scene includes its shadow maps. Savings overlap.

## Sources

All external art is [CC0 from Poly Haven](https://polyhaven.com/license). [Citrus Orchard Road Pure Sky](https://polyhaven.com/a/citrus_orchard_road_puresky) lights the scene. The surfaces use [damaged concrete](https://polyhaven.com/a/concrete_floor_damaged_01), [board-marked concrete](https://polyhaven.com/a/wood_textured_concrete), [dirty concrete](https://polyhaven.com/a/dirty_concrete), [peeling timber](https://polyhaven.com/a/wood_peeling_paint_weathered), [rusty metal](https://polyhaven.com/a/rusty_metal_04) and [denim](https://polyhaven.com/a/denim_fabric).
