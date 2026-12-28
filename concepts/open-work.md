# Open work

What is in progress, what comes next and what is waiting. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- **Collision, swinging and climbing** (`solid-and-climb`): solid railings, gantry legs, station footbridge, both hoists on the fruit house, a beam in every air shaft, pulling up onto walls, and a test that what looks solid is solid. Astra holds one thing: a sideways move during a climb can leave Pim inside a solid. Publish when that is fixed.
- **Low vaults** (`low-vaults`, on top of it) can take Pim through a railing, for instance diagonally at the 2 m step on the third terrace. They get the check that climbs have.
- **Suns and roof lights** (`suns-and-rooflights`): one sun in every sky, and roof lights that reflect it. Clear weather needs a bluer sky. Then new clips, a review, and publishing.
- **Surfaces that share a plane** (`shared-planes`): a test, and fixes for every overlap of 0.25 m² or more.

## Next

1. **Do reviewers see what Geir sees?** Give a reviewer 14 spots he has reported and 14 he hasn’t, once with today’s brief and once asking only for faults.
2. Rows Geir has prioritized in [the quality table](quality.md), then the worst flaw anyone can find.

## Waiting

- **`harbor-and-piers`:** worn harbor blocks and railway piers. It takes the weir from 15.8 to 16.2–16.4 ms, spread over many materials, so the weir needs 0.3–0.5 ms to spare first. It conflicts with the piers in `city.ts`.
- **The first new place** starts as a gray model. Show Geir the model and its painting side by side before the build, and ask whether to keep the method.

## Small things left

- The cliff by the fan works: more olive scrub down the left shoulder, a rock spur at the waterline, and rock that looks like a grid up close.
- About 24 garden and roadside trees may stand 0.3–3 m above the ground. Nobody has checked each one.
- Pim’s view ends close to a steel wall when landing by the fan.
- A sharp line between turquoise and dark water by the bank at the fan works.
- Few things to swing from along some coasts.
- Unchecked: loose stones popping in, falling water up close, most of the 64 spans between the mills, and the sound of the airship and of Graft Quay’s sail.

## Good to know

- Slowest view: the weir, 15.3–16.1 ms live on the M4.
- Reports from the game wait in `reports/` in the main folder and move to `reports/seen/` when picked up. `reports/batch/` belongs to the player. A scheduled task wakes the leading thread for them, so point it at the new thread when the lead changes.
- After a pull that adds a file `serve.ts` imports, the play server can stay on the old code. Restart it if the game doesn’t load.
