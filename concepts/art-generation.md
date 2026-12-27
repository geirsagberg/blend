# Art generation guide

How to choose Leonardo.Ai image and video models when making concept art, textures, turnarounds, or animation and modeling references for Blend. Read [the art bible](art-bible.md) first for what the paintings must look like.

## Repainting an existing scene

In the [four-scene comparison](https://geirsagberg.github.io/blend/compare/), judge the light at full size and the surface up close. Keep the originals’ deep contrast. Remove the rough grain that covers everything equally, but keep wear where rain, feet and hands leave it.

- **Seedream 5.5** is the first choice for a full repaint. It cleans up the surface while staying close to the reference across all four scenes. Pick it for Steam, where the lit windows and wet street need deep shadows.
- **Nano Banana 3** leaves even the grain almost untouched. Try it for a specific, named change when the rest should stay put.
- **FLUX 3.1** separates materials well on the pipe and brass fittings. Check the whole scene too. It flattens the light in Steam.
- **Krea 3** gives the strongest impression of brushwork. Try its warmer, softer light on upper-city terraces.

In a separate [Steam test](https://geirsagberg.github.io/blend/compare/#steam), **GPT Image 2.5 Sunburst** and **2.6 Sunburst** use the same reference and repaint prompt as Seedream. Both clean up the ceramic. Try 2.6 for brighter glints on the brass, railing and wet paving. Seedream gives a quieter finish.

These are single samples. The comparison does not test how precisely a model can make a local edit.

## Painting from text alone

[Graft Quay](graft-quay/README.md) tests nine versions of the same prompt without a reference. Use [Seedream for the site](graft-quay/site/README.md), GPT Image 2.6 Sunburst for the rail and Nano Banana 3 for the suspension. Compare the full paintings before judging surface detail.

## What works: Seedream 5.5

`bytedance/seedream-5.5` through Leonardo's MCP server is the default. At 1792 × 1008 a picture costs 26 credits without a reference, 37 with one and 48 with two. Use `quantity: 1`, `prompt_enhance: "OFF"` and `public: false`. Upload references with `create_upload` right before use, because the form expires after two minutes, and pass them in `guidances.image_reference`.

- **Keep the style:** give one painting of the same place as the only reference, and start with "A new painting of the same place and in the same painting style as image 1".
- **Keep the arm and Pom:** paint one clean picture of them first. Reuse it with "Keep the first-person arm, the glove, the hand, the puppet face Pom and the painting style of image 1 exactly as they are, at the same place and size".
- **Change a picture:** give it as the only reference, with "Edit image 1. Keep everything exactly as it is, with these changes only:" and a numbered list. This holds for tilting an object, swapping a material, removing an object and changing the light.
- **Describe how it works:** say what holds a thing up, what is tied to what, and how many meters it is beside a person of 1.7 m.
- **Draw scale and silhouettes as SVG.** It is exact and free.

It is weak at rerouting thin cables, where the old one stays, and at exact counts and even rows. A stray thin line is quicker to paint out by hand.

## What works: people

A person is painted by Seedream 5.5, modeled and rigged by Tripo Studio, and packed by `models/person.py`.

1. **Paint.** Give the picture of someone already made as the only reference, and ask for "a new character in the same painting style as image 1, in exactly the same A-pose, framing, plain light gray background and soft even light". Then describe the person, clothes that end at the hip, wear and height. Say "arms held about 40 degrees out", "a clear gap between the legs" and "five clearly separate, relaxed fingers". 37 credits.
2. **Model.** Image to model with HD v3.5, 20,000 faces, PBR textures and delight. Then rig it as a biped and export a GLB. About 65 Tripo credits.
3. **Unpack.** Tripo's files are compressed in a way Blender cannot read: `npx @gltf-transform/cli dequantize in.glb out.glb`.
4. **Pack.** `uv run models/person.py out.glb <name> <height>`, then add the name to `game/world/people.ts` and `game/look/surfaces.ts`.

For a named character, the only reference is a crop of their portrait. List what to keep and what to take away, and take away everything they carry. `models/cast.py` poses them as in the portrait and builds what they carry, and `meet` in a place's `layOut` says where they stand. Check the texture before packing: Tripo gave one of them red nails.

Every Tripo rig has the same bones, so the clips in `person-moves.glb` fit everyone. A new clip costs about 10 credits: retarget the preset on the walker and export it with all the others. Retexturing a model smears the face.

# Not tried here

Prices and claims come from makers and from sites that compare models. None of them shows gouache.

## Image models by job

| Job | Best model(s) | Workflow | Confidence | Sources |
| --- | --- | --- | --- | --- |
| **Keep painting style across new scenes** | **Gemini Nano Banana 3**; **Seedream 5.5** | Pass 1 existing painting as style ref (`Image 1`) with an explicit role (matte gouache brushwork, palette); keep style refs to 1–2. Seedream 5.5 can over-smooth unless strongly anchored. *Version notes:* **Krea 3** is an editor, not style-transfer (Krea points to **Krea 2**); **Ideogram 4.5/4.6** dropped **3.0**'s Style Reference toggle. | Medium | [google.com](https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana), [camclo3d.com](https://camclo3d.com/blog/gpt-image-2-6-vs-seedream-5-5), [fuser.studio](https://fuser.studio/articles/krea-3-prompt-guide), [ideogram.ai](https://docs.ideogram.ai/create/style-reference) |
| **Local edits & rerouting thin cables** | **Nano Banana 3** (binary mask) or **GPT Image 2.6 Sunburst** (mask or `markup`); optional pass 1 via **`fal-ai/object-removal`** | **Two-pass remove-then-draw:** thin cables leave ghosts in single-pass text edits. Pass 1 removes the old cable using a binary mask (Nano Banana 3 at ≤2K), transparent `markup` overlay (GPT 2.6, `complexity="medium"`), or `fal-ai/object-removal` (`mask_expansion`). **SAM 3** often misses thin wires on pass 1 without point refinement. Pass 2 paints the new route with a keep-clause. | Medium-High (masks); Low-Medium (thin cables) | [google.com](https://aistudio.google.com/docs/models/gemini-nano-banana-3), [openai.com](https://developers.openai.com/api/docs/guides/image-generation), [fal.ai](https://fal.ai/models/fal-ai/object-removal/mask/api), [arxiv.org](https://arxiv.org/abs/2304.00221), [sam3ai.com](https://sam3ai.com/limitations/) |
| **Same character & hands** | **Nano Banana 3**; **GPT Image 2.6 Sunburst** | Pass clean character+hands sheet (`Image 1`) + painting style (`Image 2`). Nano Banana 3 holds identity better than Seedream 5.5 in secondary comparisons; fix stray fingers locally via GPT 2.6 `markup`/mask or Nano Banana 3 mask. **Ideogram 4.6** supports `@img_1` (1–5 refs, face-focused; ~75% consistency is vendor-derived). | Medium | [renoise.ai](https://renoise.ai/blog/nano-banana-3-vs-seedream-5-5-face-swap), [camclo3d.com](https://camclo3d.com/blog/gpt-image-2-6-vs-seedream-5-5), [ideogram.ai](https://docs.ideogram.ai/create/reference-images) |
| **Exact counts, rows & true scale** | **GPT Image 2.6 Sunburst** (`complexity="high"`); **Nano Banana 3** (`thinking_level="high"`) | Feed a rough blockout or silhouette sketch (`Image 1`) + style ref (`Image 2`). **FLUX 3.1** counts inconsistently without 0–1000 bounding boxes, and BFL deprecated FLUX.1 Depth ControlNet. **`fal depth-map`** pairs with **FLUX.1** (`flux-lora-depth`), not verified as a strict ControlNet for Seedream/GPT/Nano Banana. | Medium (sketch); Low (depth map) | [flick.art](https://flick.art/blog/gpt-image-2-6-guide), [youtube.com](https://www.youtube.com/watch?v=j0Fyqrzve_8), [bfl.ai](https://bfl.ai/blog/24-11-21-tools), [fal.ai](https://fal.ai/models/fal-ai/flux-lora-depth/api) |
| **Relighting the same scene** | **GPT Image 2.6 Sunburst**, **Seedream 5.5**, or **Nano Banana 3** | Prompt light direction and color temperature on the base image while explicitly locking geometry and brushwork (watch for over-polishing). **Avoid raw `IC-Light Relight` (`iclight-v2`)** on gouache: photoreal training pushes illustrations toward realism and blurs brushwork without local frequency separation. | Medium-High (against IC-Light); Medium (frontier relight) | [openreview.net](https://openreview.net/forum?id=u1cQYxRI1H), [fal.ai](https://fal.ai/models/fal-ai/iclight-v2), [openai.com](https://openai.com/index/introducing-chatgpt-images-2-5/) |
| **Orthographic turnaround (for 3D)** | **GPT Image 2.6** (2D sheet); **Nano Banana 3** (cutout sheet). *(3D mesh: **Tripo H3.5** / **Meshy 7.1**)* | Generate front/side/back sheets in **GPT Image 2.6** (a secondary blind test used **2.6 Flare**, beating Nano Banana on left/right flip accuracy). **Meshy 7.1** (better PBR textures/auto-rig) and **Tripo H3.5** (crisper watertight base mesh) generate 3D meshes *from* multi-view sheets; they do not paint 2D turnarounds. | Medium (2D sheet); Medium-High (3D) | [token360.ai](https://www.token360.ai/en-US/blog/nano-banana-pro-vs-gpt-image-2-6-flare-character-turnaround-sheets-20994f32-93d0-4fa6-a94e-9b1c2495ba82), [all3dp.com](https://all3dp.com/1/we-tested-meshy-7-1-does-the-new-ultra-4k-really-improve-3d-prints/), [3daistudio.com](https://www.3daistudio.com/blog/tripo-3-5-3d-printing) |
| **Seamless painted textures** | **Seedream 5.5** or **FLUX 3.1** + **Nano Banana 3 / GPT 2.6** seam inpaint | **No evidence** any listed frontier model guarantees native seamless edge-wrapping (Leonardo's `tiling: true` docs cover legacy SDXL/Phoenix only). Generate a 1:1 flat top-down diffuse painting, shift 50% X/Y locally, mask and inpaint the center cross seam with Nano Banana 3 or GPT 2.6, then shift back. | Medium-High (offset+inpaint); Low (prompt-only) | [leonardo.ai](https://docs.leonardo.ai/v1.0/reference/creategeneration), [kenerateai.com](https://kenerateai.com/ai-texture-generator) |

**Other listed image models:** **Nano Banana 2.1** lacks 3's hard binary masks and RGBA cutouts ([google.com](https://docs.cloud.google.com/gemini/platform/models/capabilities/mask-edit-images)). **MAI Image 2.7** (1–5 refs, photorealism-focused) has only vendor/partner claims and no painterly concept-art evidence ([microsoft.ai](https://microsoft.ai/news/introducing-mai-image-2-7/)).

## Makers' prompt rules (edits, references, masks)

- **Seedream 5.x (ByteDance / BytePlus):** Plain hierarchical sentences, no keyword soup. Explicitly assign roles to up to 10–14 refs (`Image 1`, `Image 2`). Every edit needs both what changes and what stays locked; unreferenced regions drift. API masking is mostly text-bounded unless canvas masks are exposed ([byteplus.com](https://docs.byteplus.com/en/docs/modelark/seedream-4-0-5-0-prompt-guide), [weshop.ai](https://www.weshop.ai/solutions/models/seedream-5-5-prompt-guide-multi-turn-rgba-realism)).
- **Gemini Nano Banana 3 (Google):** Up to 14 refs; give each one job, keep conflicting style refs to 1–2, and end every edit with a **Keep Clause**. Supports **binary PNG masks** (`base_image` + `mask`, white = edit, black = lock; keep base ≤2K before upscaling, and include cast shadows inside the mask since edges blend). Use `thinking_level="high"` for layouts/masks ([google.com](https://aistudio.google.com/docs/models/gemini-nano-banana-3), [google.com](https://cloud.google.com/blog/products/ai-machine-learning/ultimate-prompting-guide-for-nano-banana)).
- **GPT Image 2.6 Sunburst (OpenAI):** Use a **two-line delta** (single change + explicit keep list). Up to 16 ordered refs—**put the base image being edited first**. Supports `mask` or transparent PNG `markup` (circles/arrows matching canvas size)—mutually exclusive. Keep system params out of prompt text; use `complexity="medium"` for local edits and `"high"` for dense layouts ([openai.com](https://developers.openai.com/api/reference/cli/resources/images/methods/edit), [replicate.com](https://replicate.com/openai/gpt-image-2.6-sunburst/readme)).
- **FLUX 3.1 (Black Forest Labs):** No negative prompts; name both old and new (`Replace X with Y`). Up to 8–10 refs (`image 1`…); keep the ref set lean. Supports 0–1000 bounding-box layout prompts ([bfl.ml](https://docs.bfl.ml/guides/prompting_summary), [bfl.ml](https://docs.bfl.ml/guides/prompting_guide_flux2)).

## Reference video for animation and 3D modeling

A short generated clip (4–5s at 480p/720p, audio off) can serve as a cheap reference for how a structure turns in 3D or how a limb or mechanism moves before coding the Blender script or animation. **Do not commit rendered video to Git.**

Leonardo does not publish a static per-model credit table; check exact costs on the web **Generate** button or the **API Pricing Calculator** ([hooked.so](https://www.hooked.so/compare/leonardo-ai-pricing), [leonardo.ai](https://docs.leonardo.ai/docs/pricing-and-plans-faq)). API/MCP credits are billed separately from web plans; on the web **Ultimate** plan ($60/mo), Motion 2.0/Fast, Hailuo 2.3/Fast, Wan 2.6, and MiniMax H3 (480p) have unlimited Relaxed mode, while Veo, Kling, and Seedance always consume fast tokens ([leonardo.ai](https://leonardo.ai/pricing)).

| Use case | Model | Why it fits | Relative cost (upstream guide) | Sources |
| --- | --- | --- | --- | --- |
| **3D modeling / camera-orbit ref** | **Veo 3.1 Lite** | Best budget 3D spatial and lighting consistency for slow camera arcs; supports first/last-frame locking. Less than half the cost of Veo 3.1 Fast. | Low (~$0.05/s at 720p) | [leonardo.ai](https://docs.leonardo.ai/docs/veo-31), [openrouter.ai](https://openrouter.ai/blog/insights/image-to-video-models-compared/), [veo3ai.io](https://www.veo3ai.io/blog/veo-3-1-lite-pricing-guide-2026) |
| **Multi-ref turnaround** | **Seedance 2.0 Mini** / **2.5 Flash** | Strong when anchored with multiple reference images (e.g., front + side painting) during an orbit; morphs props if under-referenced. | Very low (~$0.024–$0.05/s at 480p/720p) | [leonardo.ai](https://docs.leonardo.ai/docs/train-custom-element-and-generate-images), [evolink.ai](https://evolink.ai/blog/best-ai-video-generation-models-2026-pricing-guide), [mindstudio.ai](https://www.mindstudio.ai/blog/seedance-2-5-flash-review) |
| **Character, hands & joint timing** | **Kling 2.5 Turbo** / **3.0 Turbo** | Strongest for human anatomy, hand tracking, and body mechanics without limb smearing. Keep orbits ≤180° to avoid warping. | Low–Medium (~$0.075/s base) | [leonardo.ai](https://docs.leonardo.ai/docs/commonly-used-api-values), [ropewalk.ai](https://ropewalk.ai/blog/best-ai-video-generators-compared-2026-kling-hailuo-wan-seedance), [evolink.ai](https://evolink.ai/blog/best-ai-video-generation-models-2026-pricing-guide) |
| **Camera tracking / cheap drafts** | **Wan 2.6 / 3.0**; **Hailuo 2.3 Fast** | **Wan** handles 3D camera moves well (3.0 improves rotation stability); **Hailuo 2.3** is cheap for expressive weight and cloth/hair motion, though 3D volumes can drift. | Very low–Low (~$0.025–$0.05/s Flash/base; Wan 2.6 std ~$0.10–$0.125/s) | [leonardo.ai](https://docs.leonardo.ai/docs/connect-to-leonardoai-mcp), [nfxcreations.com](https://www.nfxcreations.com/blog/best-ai-video-models-compared), [makeinfluencer.ai](https://www.makeinfluencer.ai/guides/ai-video-model-pricing), [llm-stats.com](https://llm-stats.com/models/wan-2.6-t2v) |

**Skip for modeling reference:** Leonardo's native **Motion 2.0 / 2.0 Fast** is best for subtle pan/zoom loops and warps under strong 3D camera moves ([leonardo.ai](https://leonardo.ai/news/ai-video-models), [nfxcreations.com](https://www.nfxcreations.com/blog/best-ai-video-models-compared)). Avoid flagship **Veo 3.1 Standard with audio** or **Kling 4K** for reference clips (8s high-tier clips with audio can cost ~800–3,000+ Leonardo tokens; [ai-media-studio.com](https://www.ai-media-studio.com/leonardo-ai-pricing), [eesel.ai](https://www.eesel.ai/blog/leonardo-ai-pricing)).

**Cost habits:** Draft at 480p/720p, keep clips to 4–5s with audio off, and prefer 90°–180° arcs or start→end frame interpolation over a single 360° spin.

## Three tests to run first

Run these small checks before committing a new model to a full set of paintings:

1. **Two-pass thin-cable removal** (`fal-ai/object-removal`, or masked edit in Nano Banana 3 / GPT Image 2.6 Sunburst at `complexity="medium"`, vs Seedream 5.5 single-pass):
   > `Remove only the thin cable crossing the center and fill the gap with the matching matte gouache background texture behind it. Keep every other object, brushstroke, lighting angle, and color exactly unchanged.`
2. **Exact count, spacing & relative scale from a blockout sketch** (`Image 1` = 2-tone blockout, `Image 2` = existing painting; GPT Image 2.6 Sunburst `complexity="high"` vs Nano Banana 3 `thinking_level="high"`):
   > `Paint the exact layout and proportions of Image 1 using the matte gouache brushwork and palette of Image 2: place exactly 5 identical small bollards in one evenly spaced row, each one-fifth the height of the archway on the right. Preserve exact count, spacing, and relative scale from Image 1.`
3. **Hands + puppet consistency in a new gouache angle** (`Image 1` = clean hands-and-puppet ref, `Image 2` = existing painting; Nano Banana 3 vs Seedream 5.5):
   > `Paint a gouache illustration featuring the exact puppet and hands from Image 1 in the opaque brushwork, paper texture, and color palette of Image 2. Both hands hold the puppet from below in a three-quarter view, lit warmly from the left with cool shadows on the right. Keep puppet proportions and finger counts exact.`
