# Art generation guide

How to choose Leonardo.Ai image and video models when making concept art, textures, turnarounds, or animation and modeling references for Blend. Read [the art bible](art-bible.md) first for what the paintings must look like.

Stop generating when fewer than 8,000 Leonardo credits are left. Leonardo's MCP tools don't show the balance, so ask Geir before a batch.

## Concept paintings and references

A place has two kinds of picture.

- **Concept paintings** set the look and feeling of a place: the thing you remember, its light and its mood. They need not match the game's layout, and are judged on style. Repaint one when the city has moved on from it or a better model can raise its quality, and keep its light and mood.
- **References** are painted over the game from one of its views. They match the layout and show the materials, wear and objects to build. Paint one only when a view needs a concrete target, and paint it again when the geometry changes. Keep them in a `reference/` folder of the place, next to the concept paintings.

No painting keeps the rough grain that GPT Image lays evenly over everything. Repaint one that has it, as in [Repainting a scene whose layout is right](#repainting-a-scene-whose-layout-is-right). Wear belongs only where rain, feet and hands leave it.

## Painting a reference from the game

The reference sets the fidelity the game is built towards. The game only decides where things stand, how large they are and how they connect.

Paint with Leonardo. If it is unavailable, wait for it rather than use another image generator.

- Pass references as raw GitHub URLs of pushed files, or as the Leonardo URL of an earlier result.
- Set `prompt_enhance` to `OFF` whenever there are references.
- Send at most three requests at once. A fourth is often refused for the rate limit, so wait and send it again.

1. **Capture the gray model** from the view, without colors or textures. A game picture as a reference brings its simple trees and surfaces along.
2. **Paint with Nano Banana 3** (`google/gemini-nano-banana-3`, complexity HIGH, 2720 × 1530, 64 credits). Image 1 is the gray model, for layout only. Image 2 is the concept painting, for detail, light and style. Say that plants and surfaces in image 1 are placeholders. Name real species and materials.
3. **Paint the next view of the place** with the finished view as a third reference, so that the two agree.
4. **Fix single faults in enlarged crops** and paste them back. An edit of the whole picture changes other things too, so compare it with its source.
5. **Check at full size.** Lay the reference over the gray model at half opacity. Then compare crops of trees, near plants, walls, a window and the distant city with the concept painting. None may be poorer.

On Hillside Homes, Seedream 5.5 with the same two references kept the old painting's layout. From a picture with the right layout it kept the low fidelity as well. GPT Image 2.6 Sunburst was richer but busier and flatter, at 127 credits.

## Designing a new place from a block-out

Use this when the place does not exist yet, or when you are rebuilding it. It keeps the scale right without letting the game's look lead.

1. **Block it out in Blender.** [The First Deck's block-out](places/first-deck/blockout/) rebuilds the city in low poly from the game's own data and adds the new design on top. `render.sh` dumps the city and renders the views. Give each option its own function, and render it from the views the game will use.
2. **Paint with Nano Banana 3** with three references, passed as raw GitHub URLs of pushed files. Image 1 is the block-out, for layout, scale and camera. Image 2 is a painting that shows the content, such as an earlier study of the same idea. Image 3 is a finished painting of another place, for style only, such as Hillside Homes' `wide.webp`. Say which image gives what, that gray boxes are placeholders, and name real materials, trades and objects.
3. **Paint the other views** with the first finished one as image 2, so that they agree.
4. **Check the painting against the block-out.** Wrong objects are often in the block-out too, so fix the geometry there and paint again, rather than describing the fix in the prompt.

## Repainting a scene whose layout is right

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

For web research on other image and video models, never tried on Blend, see [an older version of this guide](https://github.com/geirsagberg/blend/blob/2f8d141/concepts/art-generation.md#not-tried-here).
