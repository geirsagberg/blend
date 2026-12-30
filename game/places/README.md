# Building a place

A place is one painting made real, and it can be added or taken out without touching the others. [The map](../../concepts/places/README.md) says where each lies. Its folder in `concepts/places` holds the paintings and notes for builders. `bun run capture --map <file>` draws the city from above as it is now.

Its code is in `game/places/<place>/`:

| File | What it holds |
| --- | --- |
| `<place>.ts` | Its ground, views, weather, solid shapes and layout, as a [`Place`](place.ts). Runs without a browser. |
| `surfaces.ts` | The materials that only this place has. One that a second place needs moves to [`look/surfaces.ts`](../look/surfaces.ts). |
| `draw.ts` | What moves or needs a shape of its own, as a `Drawing`. Only when needed, and never imported by the files that run without a browser. |
| `tour.ts` | A `Tour`: a bot that runs through it for clips and tests. |
| `*.test.ts` | Tests of the place and of its tour. |

Its models are in `models/places/<place>.py`, listed in `MODELS`. Names start with the place, and file names use underscores.

The hills in [`hills.ts`](../world/hills.ts) stay out of `area`. Within 12 m of it their ground is a plain slope that starts at x ±116, y −25.5 and climbs 0.8 m per meter, so land that follows the same slope meets it without a step. A place that shapes its own land gives it as `ground`, and the hills meet that instead. With `hilly` they also draw it and make it solid.

Add one line each to `PLACES`, `DRAWINGS` and `TOURS`. Taking out those lines brings the ordinary city back. Shared code asks every place in `PLACES` for what it needs, such as `seabed`, `cliff` and `tide` for the sea, and never imports a single one.

`layOut` gets the same `Tools` as the rest of the city: `build` for solid boxes, `trim` for boxes that only dress, `put` for models, `hold` for what Pom can catch, `light`, `mark`, `gather` and more in [`city.ts`](../world/city.ts).

A `mood` dims the sky and changes the haze and lamps down in a place. A place on the main route gives its solid parts as `route`, so that Pim survives a hard landing on them, and says with `carries` where it holds up the railway itself, or with `laysRails` where it also lays the rails. A view with `at` shows the trains at that second.

## Starting a new place

1. **Gray model.** Block the place out in the game with plain gray solids at true scale, where it will stand. Run and swing through it, and settle the structure, the scale and the views before anything gets a surface.
2. **Painting.** Capture each view and have an image model paint over it, with the approved painting closest to it in light and materials for the style. Tell it to keep the layout and proportions. [The art generation guide](../../concepts/art-generation.md) says which model to use.
3. **Build.** Follow the painting for light, materials and life, and the gray model for structure and scale.

## Matching the painting

A view has the same name as its painting, so `bun run capture --place <place> --out <folder>` puts them side by side and prints the frame time. `?place=<place>` starts a game there.

Work from large to small: outline and scale, then light and values, then materials, then wear. Compare after each step.

- The picture reads in gray, like the painting.
- No two neighbors are the same. Make the big pieces for this place only.
- Everything visible answers the four questions in the [art bible](../../concepts/art-bible.md), and what looks solid is solid.
- Pim can cross it at a run, swing in it, and get in and out from the rest of the city.
- A frame stays under 16 ms in every view, also in the places that can see this one. Compare `bun run capture --place all` before and after.
