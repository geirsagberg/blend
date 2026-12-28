# Open work

What is in progress, what comes next and what is waiting. Check Git and the running threads before you trust it. Replace lines when they change, and remove what is done.

## In progress

- 2026-12-28-15-17-05 · Market Street houses — “this building is too high up or needs a stepping facade up. Goes for other buildings as well”
- 2026-12-28-15-21-58 · Chimneys — “All chimneys should have a swingable ring around”
- 2026-12-28-15-24-22 · Harbor winding house — “from this side these buildings look very plain and boring”
- **Repaint the city.** All current place paintings, the ten core paintings and Crosswind. Use Leonardo only. Compare each view with the game at scale, keep the stronger design and correct the geometry in both. Start with the two views of Hillside Homes. Geir on the first pair: “this repaint keeps the low fidelity of the game; blobby trees etc. Concept art should be the absolute wanted high fidelity”. The game decides only layout and scale.
- **One builder or several?** Compare the logs of the three builders of 28 December (Market Street steps, chimney rings, fruit house) with a modeled single agent that takes them in turn. Weigh uncached input, cache writes, cache reads and output by their prices.

## Next

1. **A simple test for surfaces that share a plane.** Every overlap of 0.25 m² or more that has been found is fixed. The test on `shared-planes` found them, but it is 300 dense lines, misses pairs of very large triangles and adds up small patches that have nothing to do with each other. Write a shorter one, or do without.
2. **Do reviewers see what Geir sees?** Give a reviewer 14 spots he has reported and 14 he hasn’t, once with today’s brief and once asking only for faults.
3. Rows Geir has prioritized in [the quality table](quality.md), then the worst flaw anyone can find.

## Waiting

- **`harbor-and-piers`:** worn harbor blocks and railway piers. It takes the weir from 15.8 to 16.2–16.4 ms, spread over many materials, so the weir needs 0.3–0.5 ms to spare first. It conflicts with the piers in `city.ts`.
- **The first new place** starts as a gray model. Show Geir the model and its painting side by side before the build, and ask whether to keep the method.

## Small things left

- 24 villas and cottages in the hills have doors on a level terrace, but no steps down the slope, typically a drop of 2–2.5 m. Part of the report 2026-12-28-15-17-05.
- Market Street’s seven great stacks and the funnel of the harbor ship have no ring to swing from yet. Part of the report 2026-12-28-15-21-58.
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
