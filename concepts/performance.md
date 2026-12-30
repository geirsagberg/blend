# Performance work

How to read a profile, how to tell a real gain from noise, and what has been tried.

## Reading a profile

`bun run capture --profile` measures a spot, every view of a place, or a list from `--views`, and `--slowest` finds the spots worth measuring.

- `saves` is how much faster a frame gets without a pass. The passes overlap on the graphics card, so together they save more than a whole frame. Without `world` there are no shadows either.
- `live` runs the game at the spot, including movement, animation and uploads. The other timings redraw a frozen frame.
- `tiny` reduces each screen dimension by 20. Geometry and shadows still cost time.
- At that size, `one triangle` caps each draw at one triangle. `shared material` also replaces the world materials with one plain material. `single pass` then draws the world once, including foliage once. These comparisons include changes in sorting and shader work.
- `plain materials` draws that single world pass at full size with all its geometry. The processor and graphics card work in parallel, so the differences do not add up.
- `script` is the time of the processor. `game` is movement, animation and everything else before the drawing starts.
- Shadows are made in every other frame, and their numbers are averages.
- Below the passes stand the models with the most triangles in view. Those named `all` are merged by surface.

F shows the passes while playing, and how many pictures came late. What the graphics card needs is only in a profile, since it slows its clock when it has time to spare.

## When to time and bake

Timings and the visibility bake hold the graphics card, and the bake holds the whole machine for minutes. So they wait until work has settled.

- **Other work doesn't time or bake.** A builder whose change may cost frame time (wide geometry, shaders, lights, post-processing or particles) or changes the scenery says so in its report. The lead lists it in [open work](open-work.md) under "Waiting for timing and a bake".
- **One dedicated thread catches up** once several merges have settled: it bakes `models/visibility.bin` on main with `bun run visibility --settled`, times the places on the list, fixes or sends back any view over 16 ms, and clears the list. The bake finds out by itself [which cells to look from again](#baking-again-after-a-change). Commit `models/visibility.bin` and `models/visibility/scenery.json.gz` together.
- **Any thread may run a pure timing check** at any time, under the capture lock.

Until the bake, the game draws everything where the scenery changed. That costs about 1 ms on the median view and up to 3.2 ms at the station platform, so a branch or main without the bake reads that much high.

## Compare two versions

1. **Know the noise.** Time the same code three or four times in every view you will judge by. Most views stay within 0.1 ms. Hillside Homes jumps between about 12.0 and 12.4 ms on its own. On the MacBook, with Geir's other apps open, the slowest views vary by 1–3 ms between runs, so repeat a reading near 16 ms before you act on it.
2. **Change one thing.**
3. **Alternate.** Run old, new, old, new, each with the card to itself, and compare the pairs. `bun run capture` does that for its own timings; run other timing tools through `lockf -k /tmp/blend-capture.lock`. Use the same clock, 40 frames to settle and an even number of timed frames, since shadows are made in every other frame. Read one pixel back before and after, so that the graphics card is done when the clock stops.
4. **Check every view**, so that a gain in one doesn't cost another: the wooded hillside (`--stand=139.6,-6.6,-328.3 --yaw=2.85 --pitch=-0.08 --weather clear`), the orchards, Market Street, the baths, the station, the harbor, the fan works and Hillside Homes.
5. **Compare the pictures pixel by pixel**, in storm, dusk and ebb too when lamps, rain or steam are involved. Compare frames of a quick turn when something is left out by where Pim looks.

Name the machine beside every timing. The goal is set for the M3 Max MacBook. Compare two versions on one machine, since the Mac mini's times don't follow from the MacBook's.

Before building something large, measure the most it could save, with its own cost left out.

## What changes pixels by accident

- Sharing or sorting materials changes which of two surfaces at the same depth wins.
- `texture()` inside an `if` picks another level of detail at the edges. Use `textureGrad()`.
- Subtracting world positions in script and in a shader rounds differently.

## The MacBook and the Mac mini

The 16 ms target applies to Geir's M3 Max MacBook, where the slowest of 2,556 views took 17.4 ms at `63f1520`.

At `63f1520`, 42 views timed live at 1600 × 900 took from 1.9 ms less to 9.4 ms more on the M4 Mac mini than on the M3 Max MacBook, 3.4 ms more on average. No offset or ratio predicts one from the other within 3 ms. Orchards eye went from 12.5 to 21.9 ms and Wash Steps hall from 12.2 to 21.4, while four of the MacBook's slowest views were faster on the mini. The mini was timed once, while other agents shared it. The same day, an alternating run there gave Hillside Homes wide 13.2 ms, against 19.4 in this run.

## Tried on the M4

| Idea | Result |
| --- | --- |
| Leaving out trees, people or the fan works' water when out of view | under 0.1 ms |
| Updating transforms once per frame | 0.01 ms |
| Uploading only the used part of buffers | nothing clear |
| Sharing identical materials | nothing on the hillside, and pixels change |
| Splitting meshes that span the city | nothing clear; 64 m cells make Hillside Homes 1.1 ms slower |
| Drawing the depth of distant leaves first | 0.7 ms slower |
| Skipping lamp halos and steam that add nothing to a pixel | 0.1 ms for 60 lines |
| A tight box around the lamps | nothing clear |
| Skipping the slope textures where they don't show | nothing, and pixels change |
| Leaving out what solid things hide, worked out by the processor in the same frame | station 1.6 ms, baths 1.0, hillside and Hillside Homes nothing, for 800 lines |
| Leaving out what leaves hide too, by asking the graphics card | hillside 1.7 ms, but things pop in one or two frames late |
| Drawing things that share a shader one after another | 0.5–1 ms less script, at most 0.2 ms per frame |
| Simpler models from closer by (`LEVELS` in `detail.ts`) | kept: weir 0.5 ms frozen, 0.2 live. It was 1.0 while trunks and other thin things lost half their triangles, but that left holes |
| Leaving out a mesh once all its pieces are less than three pixels long (`GONE` in `detail.ts`) | kept: 0.6 ms on the ten slowest views, nothing clear in the views of the places. It gained less at two pixels |
| Uniforms instead of nine feature switches in `paint()` | 69 fewer programs in storm, but no faster; dropped ([below](#fewer-program-switches-and-one-world-pass)) |
| Shared uniforms in a uniform buffer, or the lamps flattened once | 1.3–1.5 ms less script, but no faster: the slowest views wait on the graphics card |
| Bloom at half size | 0.2 ms; the cost is its 13 passes, not their size |
| Shadow map at 1024 instead of 2048 | 0.1–0.2 ms |
| 5 instead of 9 taps when the steam and shade are scaled up | 0.2 ms, with more bleeding at edges |
| Larger merge cells with the Graft Quay trees and weir strips batched | Dropped. On the M4 Mac mini at 1600 × 900, 150 m / 10,000 triangles cut storm draws from 1,906 to 1,626. The slowest ten in each scan went from a median 15.50 to 15.35 ms. Replaying the same ten from `5099c86` in three alternating pairs saved 0.13 ms despite main’s stale bake. The wooded hillside took 0.62 ms longer. Larger groups changed 30 of 32 pictures. At 200 m / 20,000 and 260 m / 30,000, storm drew more triangles again. |
| 16 m hillside cells where the 4 m grid ends, with 348 still meshes from the places | Dropped. On the M4 Mac mini at 1600 × 900 with fresh bakes, the slowest ten of 2,580 views went from a median 15.51 to 15.28 ms. Nine of the new ten fell outside both grids. Replaying the original ten from `c75d768` in three alternating pairs saved a median 1.28 ms per view, including 4.45 ms on the ridge. No place slowed by more than 0.3 ms beyond noise. Of 42 pictures, 35 matched exactly. The largest difference was 223 pixels at Graft Quay. The 2,435 hillside cells and place meshes raised bake time from 270 to 346 s and the lists from 1.86 to 2.31 MB. |

## Fewer program switches and one world pass

On 29 December 2026, Neon found the slowest views bound by the CPU submitting draws: 2,082 world draws, 860 materials for 647 distinct ones, 216 programs and four walks of the whole scene in a storm view. `paint()` now returns one material per name, options and side, and the opaque draws are sorted by program before material. Still scenery keeps its world matrices, and the world, the foliage colors and the late layer are drawn in one call, with the foliage depth pass apart. On the M4 Mac mini at 1600 × 900, storm went from 17.3 to 16.3 ms and the wooded hillside from 16.6 to 16.0 ms, and 15 other views were faster or within noise. Every depth buffer stayed the same. Colors changed only where thin ropes and cables tie in depth with what is behind them, at most 2,557 pixels in one view.

Replacing nine feature switches in `paint()` with uniforms cut storm from 218 distinct programs to 149 and from 405 binds to 338. Materials stayed at 663. Across three alternating pairs at 1600 × 900 on the M4 Mac mini, the median paired frozen frame took 0.03 ms longer in storm and 0.49 ms longer on the wooded hillside. The storm live median fell from 15.75 to 15.35 ms. The experiment was dropped. Across 128 clear, storm, dusk and ebb pictures, 79,382 pixels differed by more than 2 out of 255 in at least one channel.

## WebGPU culling

The M4 Mac mini test uses Blend’s geometry at 1600 × 900 in a standalone WebGPU renderer. It freezes the city at each viewpoint, simplifies shading and holes in foliage, and excludes Pim, shadows and post-processing. These numbers measure the geometry pass. They cannot predict the total saving from a WebGL port.

The baseline checks whole meshes against the camera’s field of view. The GPU checks individual instances too. It draws likely visible objects first, builds a depth pyramid, then draws anything newly visible in the same frame. Splitting large meshes into 8–64 m pieces adds enough draw commands to lose ground at the slow weir. Keep whole meshes and individual instances.

Median savings across 12 views, including culling costs, from five alternating rounds per view. Each round measures 24 still frames or a full turn in 60 frames.

| Comparison | Still | Turning |
| --- | ---: | ---: |
| Both GPU checks versus the baseline | 0.76 ms | 0.72 ms |
| Occlusion alone versus GPU field-of-view checks | 0.41 ms | 0.39 ms |

Together the checks save over 1 ms in four still views. The slow weir saves 2.77 ms, the wooded hillside 1.62 ms, Market Street 1.30 ms and the station platform 1.05 ms. Only the slow weir clears 1 ms while turning. The fan works costs 0.12 ms more when still.

Depth matches drawing everything in all 1,512 frames, including fast turns, jumps between views, forward motion and climbs. Twenty frames have small color differences, at most 25 pixels in one frame. Moving objects and the full game shaders remain untested.

### Precomputed visibility

The WebGL test freezes the game at the same 12 views. Each 4 m cube has one list of static meshes to skip, built by looking in six directions from the center and eight corners. Moving objects, meshes within 8 m and the shadow pass stay unfiltered. The frame timings include looking up and applying the list. They exclude loading lists and crossing cell boundaries.

On the M4 Mac mini at 1600 × 900, the median saving is 1.25 ms still and 0.56 ms turning. Eight still views and two turns save over 1 ms. The lists change pixels in 103 of 288 frames. In 34 of 144 views from unsampled positions, at least one color channel changes by more than 4 out of 255. Repeating the baseline gives identical pictures.

Testing bounding boxes expanded by 1 m instead of the meshes reduces the differences to ten pixels in one of 96 frames across four spots. Three alternating rounds give these savings in milliseconds.

| View | Still | Turning |
| --- | ---: | ---: |
| Station platform | 2.15 | 0.70 |
| Hillside Homes | 0.77 | 0.25 |
| Wooded hillside | 0.73 | 0.36 |
| Slow weir | 0.45 | 0.09 |

For a direct comparison, the standalone WebGPU test runs both methods on the same geometry. It gives the original lists a skip flag per mesh with no lookup cost. Against whole-mesh frustum culling, the lists save a median 0.52 ms still and 0.41 ms turning. Live GPU culling saves 0.76 ms and 0.72 ms. At the slow weir it beats the list by 1.82 ms still and 1.08 ms turning. At the station the list wins by 0.73 ms still.

### In the game

The game uses the original lists, without the extra meter, because Geir could barely see the differences. The [bake](../models/visibility/bake.ts) covers standing and jumping height wherever Pim can walk. Swinging above those cells draws everything.

On the M4 Mac mini at 1600 × 900 in clear weather, the median saving across 25 views is 0.97 ms still and 0.73 ms turning, from three alternating rounds. The station platform saves 3.2 ms. Views over open water and at the fan works save nothing when still. The lists change pixels in 36 of 100 still pictures and 13 of 90 frames along the route. The worst has 103 pixels that differ by more than 4 out of 255.

A bake of the whole city takes about four and a half minutes in one browser. Packing the scenery into one buffer helped most, and more browsers only share the graphics card. The file is 1.9 MB. Baking a 600-cell area in one run and in three parts gave identical files.

### Baking again after a change

`models/visibility.bin` begins with a hash of the scenery it was made from. The game works out the same number, and skips nothing when they differ. `fingerprint` in [`visibility.ts`](../game/world/visibility.ts) makes it from what each thing was built from: the hash of its model file or the numbers of its box, its place, turn and size, and three of its corners. In Bun on the M4 Mac mini that takes 17 ms.

`models/visibility/scenery.json.gz` holds the fingerprints piece by piece, with a box around each, in 1.7 MB. Only the next bake reads it.

The next bake compares the pieces, in [`changes.ts`](../models/visibility/changes.ts). A list still holds when every changed piece is hidden from its cell, both where it was and where it is now, because what is hidden hides nothing itself. The bake looks from every cell for the boxes of the changed pieces, behind everything that has not changed. It bakes the cells that see one, however far away, and copies the other lists, whatever numbers their meshes have now.

So there is no area to choose, and `bun run visibility --settled` is the same command after any change. It bakes everything when the record is missing or belongs to other lists, and when the code that decides what a bake sees has changed.

On the M4 Mac mini, moving a house in the open valley by a meter left 6,215 of 15,665 cells to bake, and took 208 s where a bake of everything took 276 s. Moving a street lamp left 2,950. The lists were the same as those of a fresh bake in all 4,310 cells compared.

## Concrete at Hillside Homes

Keep the 1K scan with [generated grain](../textures/pack.py) for now. In the WebGPU landing, Geir found the 4K concrete noticeably better. Its worn patches and pits vary more across each slab. The grain brings out fine detail on the treads, but the paving still looks softer. The comparison held lighting, geometry and displacement fixed. The scans show different concrete, so we can’t tell how much of the difference comes from resolution.

Blend’s two 1K maps and 512 × 512 grain tile total 334 kB as AVIF. The spike’s 4K color, normal and roughness maps total 32.8 MB as JPEG. That excludes displacement. We haven’t measured a 4K version packed as AVIF for Blend.

The grain adds one texture read within 3.5 m. On the M4 Mac mini at 1600 × 900, the median change across 37 views was +0.14 ms per frame. Timings varied widely. The wide weir took about 16.7 ms with or without grain. The stair clip showed no obvious tiling or added shimmer.

## Startup on the M4 Mac mini

These are median times in seconds from three cold Chromium loads per version at 1600×900. The production build ran over local HTTP. The game submits its first frame before it enables the start button. File requests overlap world building.

| Startup step | Baseline | With baked detail and reused yard bounds |
| --- | ---: | ---: |
| City layout | 1.23 | 0.65 |
| Wear and city lighting | 0.17 | 0.16 |
| Sea survey, waves and currents | 0.60 | 0.58 |
| Other world building and file waits | 2.44 | 2.31 |
| Model detail lists | 2.89 | 0.44 |
| Remaining texture wait | 0.04 | 0.04 |
| Sky lighting | 0.09 | 0.11 |
| Roof and floor heights | 0.14 | 0.15 |
| Shader compile | 0.97 | 1.00 |
| Drawing each version once | 1.61 | 1.66 |
| Set up controls, resize and draw the first frame | 0.39 | 0.34 |
| Navigation to first game frame | **10.81** | **7.62** |
| Longest main-thread task observed | **3.35** | **0.99** |

- Yielding between startup steps and between batches let Chromium paint the bar throughout startup. With browser simplification still in place, the longest task was 1.32 s and the median full load was 11.32 s. Shader compilation can still hold the main thread for most of a second.
- `bakeModels` runs the same detail selection as the game. Each GLB carries the lists for that model. Raw lists added 35.7 MB to the model library. Gzipping differences between successive indices brings the addition down to 1.44 MB, about 1% of the library.
- `streets` reuses the bounds of solids while it lays out each yard. The complete layout fingerprint matched in three paired Bun runs, including all 57,104 solids.
- All 23 place PNGs matched byte for byte. The 25 live profile views drew in 15.6 ms or less. The tight weir view took 15.5–15.6 ms live and 16.9–17.0 ms frozen, within 0.3 ms of the frozen baseline.

Three alternating pairs also measured from the first model request to the last model response, including the time between requests. That span fell from 5.71 s to 3.63 s as later models started sooner. The texture request span fell from 5.68 s to 3.44 s. Model requests carried 1.47 MB more on a cold load. The median first frame in those pairs was 10.14 s before and 7.48 s with baked detail and reused bounds.

Local startup spends more time building and warming the complete scene than waiting for files at the end. Measure on a slower connection before changing how the city arrives during play.

### Halving startup on local HTTP and GitHub Pages

At `4db6fc7` on the M4 Mac mini at 1600×900, three alternating pairs of cold Chromium loads of `bun run build` (`dist/`) were measured over local HTTP, over a throttled GitHub Pages stand-in (50 Mbps down, 25 ms RTT, gzip on text/JS/HTML/JSON — chosen to match typical home broadband to Fastly/GitHub Pages CDN), and over a LAN / Wi-Fi stand-in (150 Mbps down, 4 ms RTT, two pairs).

| Startup step (median s) | Local old | Local new | GH Pages old (50 Mbps / 25 ms) | GH Pages new (50 Mbps / 25 ms) |
| --- | ---: | ---: | ---: | ---: |
| Navigation (`index.html` + JS) | 0.024 | 0.022 | 0.155 | 0.150 |
| City layout (`boot`) | 1.103 | 0.660 | 1.086 | 0.674 |
| Wear and city lighting (`wear`) | 0.190 | 0.106 | 0.189 | 0.115 |
| People (`people`, overlapped) | 0.135 | 0.000 | 1.558 | 0.000 |
| Sea survey, waves, currents, clouds (`sea`) | 0.621 | 0.118 | 0.606 | 0.098 |
| Hills (`hills`) | 0.172 | 0.136 | 0.162 | 0.092 |
| Built boxes, shadows, marks (`boxes`) | 0.492 | 0.137 | 0.492 | 0.039 |
| Model fetch & parse wait (`models`) | 0.293 | 0.143 | 6.499 | 5.326 |
| Placement & merge (`placement`) | 0.402 | 0.287 | 0.411 | 0.163 |
| Model detail lists (`detail`) | 0.440 | 0.243 | 0.415 | 0.111 |
| Houses (`houses`) | 0.606 | 0.216 | 1.239 | 0.215 |
| Trains, birds, floats | 0.029 | 0.018 | 1.115 | 0.018 |
| Places (`places`) | 0.546 | 0.346 | 2.950 | 0.381 |
| Plants (`plants`, deferred) | 0.043 | 0.000 | 0.497 | 0.000 |
| Remaining texture wait (`textures`) | 0.042 | 0.000 | 0.126 | 0.140 |
| Sky lighting (`skies`) | 0.109 | 0.019 | 0.106 | 0.021 |
| Roof and floor heights (`heights`) | 0.167 | 0.152 | 0.164 | 0.153 |
| Shader compile (`shaders`) | 0.871 | 0.741 | 0.789 | 0.755 |
| Warmup (`warmup`) | 1.679 | 0.380 | 1.676 | 0.386 |
| Controls, resize and first frame | 0.367 | 0.095 | 0.342 | 0.096 |
| **Navigation to first game frame** | **8.29** | **3.77 (-54.5%)** | **20.54** | **8.94 (-56.5%)** |
| Longest main-thread task | 1.10 | 0.66 | 1.09 | 0.67 |
| Requests before playable | 596 | 15 | 596 | 13 |
| Transfer before playable (MB) | 91.52 | 52.32 | 90.34 | 46.91 |
| Shader programs linked | 299 | 263 | 299 | 263 |

On the LAN / Wi-Fi stand-in (150 Mbps, 4 ms RTT), median cold load fell from **11.50 s** to **4.72 s (-58.9%)** across two alternating pairs (`dist/`). On `bun run play` (`game/serve.ts`, where Geir plays over LAN during development), models are still served unpacked and uncompressed (~161 MB across 500+ requests) for instant dev reload, so file transfer still dominates there; serving `dist/` gets the full transfer and request-count cut.

What saved the time:
- **Warmup (-1.30 s local, -1.29 s GH Pages):** `warmUp()` previously rendered all 8 `REACHES` LOD levels including 2048×2048 shadow maps and planar mirrors on every pass; passes 2–8 linked zero new shaders. One 1×1 pass skipping the throwaway shadow map and mirrors uploads every buffer, texture and Metal PSO, and frame 1 immediately renders the real shadow map and mirrors.
- **Gzipped model packs, AVIF texture packs and boot-time prefetch (-6.9 s on GH Pages, -0.45 s local):** `bake-detail.ts` packs startup Meshopt GLBs (with raw detail chunks instead of 300+ separate nested gzip streams) into 6 size-balanced gzipped streams (`pack-0..5.bin`, 33.2 MB total vs 78.5 MB loose Meshopt GLBs, since GitHub Pages does not gzip `.glb` files) and packs AVIF textures into `textures/pack-0..1.bin` (8.2 MB, pre-decoded with `createImageBitmap`). `boot.ts` starts fetching packs and binary tables immediately before importing `main.ts`, overlapping transfer and decode with layout and world building. Gated by `--define __PACKED__=true` in `bun run build`, so `bun run play` and `bun run capture` fall back cleanly to loose files with zero 404s.
- **Baked sea fields & fast clouds (-0.50 s):** `bake-detail.ts` writes `sea.bin` (902 kB gzipped, lossless byte-shuffled `chart`/`waves`/`drift`/`breaks`), and `clouds()` uses flat typed-array octaves (186 ms to 19 ms, bit-exact). `estuary.ts` also uses typed arrays for live fallback in `bun run play`.
- **City layout, wear, geometry builders and places (-1.65 s local):** O(N) `trim` in `city.ts`, spatial grids in `houses.ts`/`spans.ts`/`yards.ts`/`wear.ts`, zero-allocation typed-array builders (`boxesGeometry`, `boxesShadowGeometry` with normals preserved for `normalBias`, `marksGeometry`, `stones.ts`, `houses.draw.ts`, `mergePieces` + lazy `detailOf` in `detail.ts`), early overlapped `drawPeople()`, and faster `hills.draw.ts`/`harbor`/`weir`/`orchards` builders.
- **Lazy sky PMREMs, parallel foliage-depth compile, non-blocking shore audio (-0.49 s local):** `Painter.prepare()` builds only the initial weather's PMREM at startup (28 → 3 links, 109 ms → 19 ms) and builds other weathers lazily on demand; `compile()` gathers foliage first and compiles `[scene, air, foliageDepth]` in parallel; `loadShore()` no longer blocks startup or first frame.
- **Deferred invisible assets (3.5 MB in `pack-later.bin`):** `drawPlants()` (`hill-*-near.glb`, `undergrowth`, `shale`, `rosette`, `turf` — closest is 46 m / 130 m from start vs 41 m / 17 m draw cutoff) and far named people (`oma` 288 m, `ama` 474 m, `halibut` 482 m — culled beyond 110 m) stream in immediately after frame 1. `game.settled` awaits them in `capture/page.ts`.

Tried and dropped:
- **Clamping `drawRange` to 3 indices and `InstancedMesh.count` to 1 during `warmUp()`:** Only saved ~13 ms (the remaining ~0.38 s in `warmUp()` is Metal PSO finalization and buffer/texture upload, not vertex shading) and corrupted the weir spray `InstancedMesh` (causing 72,584 differing pixels in `weir-crest`). Dropped.
- **8-vertex position-only `boxesShadowGeometry()` without normals:** Saved a few milliseconds, but `Painter` uses `sun.shadow.normalBias = 0.35`, shifting box shadows by up to 35 cm without vertex normals. Reverted to 24-vertex boxes with normals (still skipping UVs).
- **Batching 400 `sheet.ellipse(..., 0, 7)` calls into one `fill()` in `orchards/draw.ts`:** Changed Skia's canvas winding/overlap on `orchards-eye` (2,594 pixels > 4/255). Reverted.
- **Deferring `train-*` models or splitting `sky-*.avif`:** A moving train starts 16 m from `START_POSITION`, so trains cannot be deferred; all 7 `sky-*.avif` textures total 0.52 MB, too small to warrant a second texture waterfall.

Quality check (`bun run capture --place all`, 32 views at 1600×900): 5/32 views matched byte-for-byte, 611 pixels across all 46M pixels (0.0013%) differed by more than 4/255 (sub-pixel shadow/reflection/water glint rounding), all live frame times stayed within noise of `main` (max 15.2 ms vs 15.5 ms), and `hashes.json` (513 models) and the stale-scenery warning matched `main`.

## How fast the tests run

On the M4 Mac mini, `bun run check` takes about 14 s and `bun run sweeps` about 18 s. Tried for the check:

| Idea | Result |
| --- | --- |
| The sweeps out of the check, in `*.sweep.test.ts` | kept: 33 s to 14 s, and 120 s to 34 s in the publish run |
| 4, 6 or 10 workers | kept 4, the fastest |
| `near()` sorting a typed array instead of a list | reverted: it broke the First Deck tour, through the collision bug fixed in `10e326a`. Not measured since that fix |
