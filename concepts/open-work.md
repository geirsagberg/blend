# Open work

What is in progress, what comes next and what is waiting. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Repaint the city.** All current place paintings, the ten core paintings and Crosswind, one place at a time. Show Geir each place before the next. Follow [the method](art-generation.md#repainting-a-place-so-that-it-fits-the-game), use Leonardo only, and correct the geometry in the game too. Hillside Homes is done.

## Next

1. **A simple test for surfaces that share a plane.** Every overlap of 0.25 m² or more that has been found is fixed. The test on `shared-planes` found them, but it is 300 dense lines, misses pairs of very large triangles and adds up small patches that have nothing to do with each other. Write a shorter one, or do without.
2. **Do reviewers see what Geir sees?** Give a reviewer 14 spots he has reported and 14 he hasn’t, once with today’s brief and once asking only for faults.
3. Rows Geir has prioritized in [the quality table](quality.md), then the worst flaw anyone can find.

## Waiting

- **WebGPU.** [Culling](performance.md#webgpu-culling) clears Geir’s 1 ms bar in some views. The parallax comparison on brick and setts is still open.
- **`harbor-and-piers`:** worn harbor blocks and railway piers. It takes the weir from 15.8 to 16.2–16.4 ms, spread over many materials, so the weir needs 0.3–0.5 ms to spare first. It conflicts with the piers in `city.ts`.
- **Arches under the other decks.** Geir prefers arches and out-fanning piers, as on [the First Deck](places/first-deck/README.md), Wash Steps and the orchards. Rework the decks that stand on straight columns, but keep one older deck on straight stilts, such as the one near (−40, 33, −34), with a reason in [the story](story.md).
- **The first new place** starts as a gray model. Show Geir the model and its painting side by side before the build, and ask whether to keep the method.

## Small things left

- The First Deck:
  - The signs over the puppet makers' shops are blank.
  - The mirrors stand still, set for the afternoon sun.
  - The lift cages don't move.
  - The slot in the stage floor is shut, because it lies across the way to the leap.
  - The lane's ground has little contrast.
  - The wall under the light well is dark.
  - The concrete collar in the light well is bare.
  - The roof ladder and the rail of the sliding door have no brackets.
  - Swung from the top ring beam in the light well, Pom's rope passes through the hall slab above.
- Hillside Homes differs from its paintings in these ways:
  - The right stair wall needs to step up to a concrete pier that carries the handrail.
  - The greenhouse needs clear glass, a gable roof and warm light inside.
  - The right washing-line post belongs on the landing, bolted down and apart from the door lamp. The thin pole under the lamp goes.
  - The mast on the roof needs guy wires.
  - Walls by the stair are pale concrete, not pink or red, and the loggias have olive shutters.
  - Umbrella pines and cypresses stand on the ridge.
  - The train is red with lit windows.
- 24 villas and cottages in the hills have doors on a level terrace, but no steps down the slope, typically a drop of 2–2.5 m. Part of the report 2026-12-28-15-17-05.
- Market Street’s seven great stacks and the funnel of the harbor ship have no ring to swing from yet. Part of the report 2026-12-28-15-21-58.
- The cliff by the fan works: more olive scrub down the left shoulder, a rock spur at the waterline, and rock that looks like a grid up close.
- About 24 garden and roadside trees may stand 0.3–3 m above the ground. Nobody has checked each one.
- Pim’s view ends close to a steel wall when landing by the fan.
- A sharp line between turquoise and dark water by the bank at the fan works.
- Few things to swing from along some coasts.
- Unchecked: loose stones popping in, falling water up close, most of the 64 spans between the mills, and the sound of the airship and of Graft Quay’s sail.

## Good to know

- [WebGPU landing](../spikes/landing/README.md) and [concrete comparison](performance.md#concrete-at-hillside-homes).
- Slowest view: the weir, 15.3–16.1 ms live on the M4.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when picked up. `reports/batch/` belongs to the player. A scheduled task wakes the leading thread for them, so point it at the new thread when the lead changes.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
