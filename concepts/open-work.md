# Open work

What is in progress and what comes next. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Raise the game towards its paintings**, the widest gap first, with Geir's sign-off on each place. Choose it from a sheet of every view beside its concept painting. When a view needs a concrete target, [paint a reference](art-generation.md#painting-a-reference-from-the-game) from its gray capture. `bun run capture --place all` makes the pictures, and `--gray` the gray model. The First Deck's theater is done. Wash Steps' hall is built on `t3/wash-steps-hall-towards-its-painting`, with the arched tower, lit washrooms, the stair in the wide arch and the sheet line. Astra says go; it waits for Geir's sign-off, then a bake. The weir from the pier is built on `t3/the-weir-from-the-pier-towards-its`: one unbroken falling sheet, low white water at its foot, foam lines on the sea, and a granite mooring pier with bollards. Astra says go; it waits for Geir's sign-off, then a bake. The drop below the leap is built on `t3/the-drop-below-the-leap-towards-its`: broken, sunlit steam over a lived-in lower city, a wing curtain and a sandbag on the stage, and a view turned towards the fly tower's leg. Astra says go; it waits for Geir's sign-off, then a bake. The main still crosses the view; a reference painted from the game with the main in place would let Geir choose.

- **Fewer programs, materials and passes.** Neon measured where a slow frame's CPU time goes, on the M4 Mac mini in the storm view above and on the wooded hillside. It found 2,082 world draws, 860 materials for 647 distinct ones, 216 programs, 812 program switches and four walks of the whole scene. Its first two ranks saved nothing and were dropped: fewer shader variants in `paint()`, and larger merge cells ([tried](performance.md#tried-on-the-m4)).

  Shared `paint()` materials, draws sorted by program, still matrices and one world pass are in. So is leaving out still scenery under three pixels. With the bake of `8cc197d`, the station platform takes 11.6 ms and the baths 11.1–11.8.

  Neon looked again from that bake, on the M4 Mac mini at 1600 × 900. The slowest views are bound by the graphics card, with the CPU about 13 ms below them. None of the slowest ten has a baked cell: the bake stops at hillsides (`reach.ts`), and the places' own meshes are never in the lists, because `buildWorld` in `scene.ts` makes the scenery before `drawPlaces()`. Neon's ranks, each measured in live pairs:
  1. Coarse hillside cells in the bake, and the places' still meshes in the scenery: weir 16.7 → 12.8 ms, ridge 15.5 → 8.5, storm 15.6 → 11.5, wooded hillside 15.7 → 13.3, as a ceiling. Check first with about 20 coarse cells around the slowest spots.
  2. Close foliage handing over to canopy at 18–28 m instead of 27–44 m (`plants.draw.ts`, the `smoothstep` in `paint.ts`): 0.2–1.4 ms. Risk: silhouettes soften or pop.
  3. Ambient occlusion with 8 taps and a clamped radius, and the lamp halos at half size (`STEAM_AND_SHADE` and `COMPOSE` in `painter.ts`): 0.8–1.1 ms in every view.
  4. Bloom in 5 passes, blended in `DEVELOP`, instead of `UnrealBloomPass`'s 13: about 0.4–1.2 ms.

## Next

Geir's reports from the game always come first.

- **The harbor's waves** (report `2026-12-29-09-57-11`) play from the recording Geir approved, in [`shore.ts`](../game/sound/shore.ts). Geir still has to judge its level against the city and how far it leans to the side, in the harbor: `LEVEL` in `shore.ts` and the lean of 0.25 in `sound.ts`.

1. **No rough grain in any painting.** Every painting [the places](places/README.md) follow has been repainted with Seedream 5.5, and [the comparison](https://geirsagberg.github.io/blend/compare/) shows each one beside its original. Geir goes through the other studies one at a time, and only those he points out are repainted.

Then the worst flaw in [the quality table](quality.md), everywhere it occurs.

## Waiting for timing and a bake

Merged changes that may cost frame time or changed the scenery, for the thread that catches up ([when to time and bake](performance.md#when-to-time-and-bake)).

Nothing waits. The bake of `8cc197d` covers every merge before it.

## Choices to look at

Choices the lead made without Geir: one line each, with the reason and the commit. Geir removes a line when he has looked at it.

- Less glare at dusk was started without Geir asking, after Astra named it the largest gap at Wash Steps' hall. It changed `drama` from 1.1 to 0.5 and `disc` from 1 to 0.3 in `WEATHERS.dusk`. `git revert -m 1 f986fa8` takes it out.
- Pom is on the outside of the cuff, the study's Palm out, at Geir's word in the builder's thread. [Train](train.webp) still shows Pom on the palm side and wasn't repainted. To make Pom look less wide beside the hand, the right wrist sits 20 mm further forward in `RIGHT.ready`, `RIGHT.brace` and `RIGHT.air` (ce5d9c6).
- The air shaft that rose from the lower tunnel through the station tunnel's floor is gone, with its tower, grille and Pom's hold, because the line passes over itself there (8527d16).
- The weir's bridge sits 29 cm lower so that it meets the tunnel mouths, with three steps up to each tunnel walk. The other three mouths may end their tunnel walks in the same kind of drop, which nobody has looked at (8527d16).
- The sun mirror has four winches, two ropes on each pivot, so the pulls balance. The east one stands in a 10 m roadway with room to pass on both sides. Up close its square panes look a little like a window (a097c85).
- One long, dark bed crack crosses the fan works' cliff below the lamp. Astra found it too strong up close and would break it in one or two places. It went out as it is, since every finding of the review was fixed.
- The recorded sea falls silent on Market Street, about 45–50 dB below its level at the water, as Astra advised. Nothing else of the sea plays there, since the low noise called `sea` is gone at Geir's word.
- The decks at (52, −26) and (−40, −118) each keep one bay open, so the trusses' swings and the railway pass through. Building the arches removed the house at (72, 34) and the chimney rings near (−49, −175) and (44, −13) (dbb21c1).

- The lift lanterns went out without a visible filler cap. Astra rated it low, and the place notes say who refills them (306c5c9).
- The Lift Court has a reference from the `lifts` view only. The second view captured from inside the court had Pim's arms in it, so the builder works from one painting (47495e6).
- To give every hill home steps that reach walkable ground, 24 homes stand up to 4.5 m to the side of where they were, and 16 up to 0.47 m higher (500068a).
- The theater's `stage` view keeps its camera on the first rows, so its planters don't show as in the painting. Moving it would only change the picture, not the play (f4b5d34).

## Good to know

- The route in the README is a showcase. Its bot test must keep passing, but the work above comes first.
- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest views: the ten from `bun run capture --slowest 10`, 15.3–16.5 ms live on the M4 Mac mini with the bake of `8cc197d`, the slowest in afternoon at the weir (210, 27.3, −630). Every `--place` view takes at most 14.1 ms there. The mini doesn't predict the MacBook, where the ten took 16.4–17.3 ms at `63f1520`.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when picked up. `reports/batch/` belongs to the player. The "Report from Blend" scheduled task wakes the lead for them.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
