# Far-away trees

Research for report `2026-12-30-13-56-25` (First Deck, afternoon): “How do other games make far away trees look better?”

**Recommendation: option 1, then tune option 2 by eye.** Give the far crowns shade: dark between and under them, light on top. A rough version already turns the hill from separate balls into a wood, with no new triangles or draws. Build new crown shapes (option 3) only if the round outlines still bother Geir after that.

## What is wrong in the view

The picture is `before/2.00.png` in the [picture folder](#pictures), and `compare.jpg` puts it beside the probes. The hill is about 150 m away and further.

Within 27 m, trees are drawn with branches and leaves (`drawPlants` in [`plants.draw.ts`](../../game/world/plants.draw.ts)). From 27 to 44 m these dissolve, pixel by pixel, into a far crown. Everything in this view is far crowns: `hill-wood-*` is six trees of three lumpy balls each (`wood` and `crown` in [`hills.py`](../../models/hills.py)), and the `CANOPY` shader in [`foliage.ts`](../../game/look/foliage.ts) paints leaf noise on them.

1. **No shade between the crowns.** This is the main fault. Trees on the hills cast no shadows (`stand` in [`models.ts`](../../game/world/models.ts) leaves them out), and nothing tells a crown that its neighbor blocks the sky. The only shade comes from which way the surface faces, so every ball is lit alike, down to its foot.
2. **Every crown is a ball.** Beyond 85 m the shader stops cutting holes and only nibbles at the edge. The finest leaf noise fades out between 90 and 220 m. `LEVELS` in [`detail.ts`](../../game/world/detail.ts) also simplifies the balls with distance.
3. **The colors are bright and vary from ball to ball.** Yellow-green beside blue-green separates the balls further.
4. **Little air.** By the formula in `hazed` ([`sky.ts`](../../game/look/sky.ts)), haze takes about a tenth of the picture at 160 m and a sixth at 250 m. The ridge is nearly as strong as the near slope, though the art bible wants distance to go hazy.
5. **No trunks.** `wood` gives the far model none, so crowns at the edge of a clearing rest on the grass.

## How others do it

- **Light the wood, not the tree.** Bruneton and Neyret list what makes a far forest look real [1]: tree bases and insides darker than the tops, darker ground under trees, brighter woods with the sun behind you, a bright rim on backlit trees. They compare each with photos. Crysis stores the shade inside a plant in its vertices [2], and the Horizon Zero Dawn talk describes the same [3].
- **Swap far trees for pictures.** An impostor is one card that shows the tree as seen from the nearest of many baked directions. Epic's guide suggests 12 × 12 directions for distant foliage and a 2048 texture, blends three of them, and gives 8 triangles against 72 for crossed cards [4]. Far Cry 4 used displaced billboards in the distance [5].
- **Bake whole mountains.** Ghost of Yōtei bakes distant mountains into textures [6]. Blend's hills are too close for that, since single trees are easy to see.
- **Calm the far leaves.** SpeedTree's chapter in GPU Gems 3 lowers the shine with distance to stop shimmer, and dissolves one level of detail into the next [7]. Blend already dissolves.
- **Let the air do the rest.** Haze that takes a warmer color towards the sun gives scale cheaply [8]. Blend's `hazeColor` already does this, so only the amount is in question.

Wind isn't worth adding here. At 150 m a 20 cm sway is about one pixel on a screen 900 pixels high.

## Options, best look for the frame time first

No option has been timed. The costs are estimates to check in a timing round.

| | Look gained | Frame time | Work |
|---|---|---|---|
| 1. Shade in the crowns | Large | Probably within noise: one more value per vertex and a few lines of shader | Small |
| 2. More haze | Medium | None: one number per weather | Tiny, but Geir must judge it |
| 3. Better far crowns | Medium to large | More triangles and more cut-out pixels on every wooded view, perhaps some tenths of a millisecond | Medium |
| 4. Impostors | Large only together with 1 | Unclear: far fewer triangles, but several texture reads per pixel and more overdraw | Large |

### 1. Shade in the crowns

Bake into each far crown how open every point is to the sky, and how high it sits in the crown. The far crowns carry UVs that their shader never reads, so there is room. `CANOPY` then darkens what is low or closed in, holds the sun back there, calms the colors, and adds a thin rim when the sun is behind.

- **Touches:** `crown`, `wood`, `oak` and `scrub` in `hills.py` and their `.glb` files, `CANOPY`, and `LAID_OUT` in [`paint.ts`](../../game/look/paint.ts).
- **Probe A** did this with 24 rays per point when the models load. The crowns join into a wood, and the clearings stand out.
- **Watch for:** the probe is a little too dark. The jump from bright close leaves to darker far crowns at 27–44 m needs matching. New `.glb` files also make the visibility lists stale until the next bake.

### 2. More haze

Raise `haze` for `afternoon` in [`weather.ts`](../../game/look/weather.ts), and look at the other clear weathers.

- **Probe B** doubled it, from 0.5 to 1.0. Alone it only makes the balls paler. With option 1 (**probe AB**) the ridge falls back and the hill gets its size.
- **Watch for:** it changes every view in that weather, the city included. About 0.75 may be enough.

### 3. Better far crowns

Rebuild the far crowns in `hills.py` with several smaller tufts of uneven size instead of three balls, flatter undersides, and simple trunks. Cut finer gaps in the edge beyond 85 m in `CANOPY`, with noise that stays a few pixels wide so it doesn't shimmer.

- **Touches:** the same models, `CANOPY`, its copy in `DEPTH_FRAGMENT`, and maybe `LEVELS`.
- **Watch for:** `hill-wood-*` stands in about 2,400 places at 648 triangles each before simplification, so each added triangle counts. It needs a timing and a bake.

### 4. Impostors

Bake each hill tree from 8 × 8 or 12 × 12 directions on the upper half of a sphere, with color, normal, openness and depth, and draw one card per wood beyond about 60 m.

- **Touches:** a new bake step, a new material, `stand`, the visibility bake, and the texture packs. Two 2048 textures take about 43 MB of graphics memory per model uncompressed, with their smaller copies.
- **Probe N** drew the close trees all the way out, which is roughly what the impostors would be baked from. The outlines and trunks are much better, but without option 1's shade the hill becomes flat, busy noise.
- **Watch for:** cards cut into slopes and houses unless they write depth, and blended views ghost. A three.js developer reports 200,000 trees this way, with impostors from 100 m [9], so it can be done in WebGL.

Hill shadows were left out of the ranking. They would redraw the woods into the shadow map, which already takes a fifth of a frame, and option 1 gives most of the look.

## Pictures

On the MacBook, in `~/Movies/Blend/2026-12-30-far-trees-research/`:

- `compare.jpg`: today and three probes, the same part of the view
- `before/2.00.png`: the report's view
- `probe-A/`, `probe-B/`, `probe-AB/`, `probe-N/`: the whole view for each probe, with close-ups in `crop-*.png`
- `probe.py`: the throwaway edits behind the probes, run from the root of a clean checkout. It resets `game/` first.

## Sources and gaps

1. [Real-time Realistic Rendering and Lighting of Forests](https://inria.hal.science/hal-00650120), Bruneton and Neyret, 2012. Read in full. Its trees took 10.6–18 ms on graphics cards from 2010, so take the lighting from it and not the renderer.
2. [Vegetation Procedural Animation and Shading in Crysis](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis), GPU Gems 3
3. [Between Tech and Art: The Vegetation of Horizon Zero Dawn](https://www.gdcvault.com/play/1025530), GDC 2018. Only the abstract and a [garbled transcript](https://www.cnblogs.com/cainiao001/p/10635721.html) were read, not the slides.
4. [Impostor Baker](https://dev.epicgames.com/documentation/en-us/unreal-engine/impostor-baker-plugin-in-unreal-engine), Epic
5. [Rendering the World of Far Cry 4](https://www.gdcvault.com/play/1022235/Rendering-the-World-of-Far), GDC 2015. Abstract only.
6. [Ghost of Yōtei tech deep dive](https://blog.playstation.com/?p=411201), PlayStation Blog
7. [Next-Generation SpeedTree Rendering](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-4-next-generation-speedtree-rendering), GPU Gems 3
8. [Better fog](https://iquilezles.org/articles/fog/), Inigo Quilez
9. [A forest of octahedral impostors](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735), three.js forum

Sources 2–9 were read through a page-reading helper that reported what each says.

- Not read: Ryan Brucks's [post on octahedral impostors](https://shaderbits.com/blog/octahedral-impostors), which came back empty, and the Witcher 3 landscape talk, where only the abstract was open.
- No developer source was found on far trees in Breath of the Wild or Ghost of Tsushima.
- The probes were seen in one view and one weather, as still pictures. Shimmer in motion, storm, dusk and the hand-over at 27–44 m are unchecked.
